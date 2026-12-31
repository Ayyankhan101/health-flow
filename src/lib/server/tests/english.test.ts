/** Whatever language a patient uses, the doctor also gets it in English. */
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent, reportVersion, symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import type { EnglishRequest, EnglishTranslator, LlmProvider } from "@/packages/llm";
import { bookAppointment, doctorAppointments } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { answerFollowUp, removeDraft, startIntake } from "../intake";
import { patientHistory } from "../records";
import { patientReport, saveReport } from "../reports";
import { appointmentReport, reviewReport } from "../review";
import { translateReport } from "../translation";
import { aPatient, aSlot, anApprovedDoctor, stopTheClock } from "./fixtures";

const COUGH = "مجھے دو دن سے کھانسی ہے";
const SCHOOL = "بیٹے کو سکول سے لگی";

/** Gives the English of these texts, and remembers what it was asked. */
function speaks(english: Record<string, string>) {
  const asked: EnglishRequest[] = [];
  const translator: EnglishTranslator = {
    id: "stub",
    toEnglish: async (request) => {
      asked.push(request);
      return request.texts.map((text) => english[text] ?? `[${text.length} letters]`);
    },
  };
  return { asked, translator };
}

const broken: EnglishTranslator = {
  id: "broken",
  toEnglish: async () => {
    throw new Error("Groq request failed (429)");
  },
};

/** Reads the complaint into English, as the service does, and nothing else. */
const reader: LlmProvider = {
  id: "stub",
  extract: async ({ utterance, question }) => ({
    intent: "answer",
    updates:
      question.slot === "chief_complaint"
        ? [{ slot: "chief_complaint", value: "Cough", quote: "کھانسی" }]
        : [{ slot: question.slot, value: utterance, quote: utterance }],
  }),
};

/** One answer stays in the patient's own words; the other questions are skipped. */
async function aFinishedDraft(locale: "ur" | "en" = "ur", first = COUGH) {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale });
  let draft = await startIntake(
    patientId,
    { description: first, locale, specialty: "General Physician" },
    locale === "ur" ? reader : undefined,
  );
  if (locale === "ur") {
    draft = await answerFollowUp(patientId, draft.submissionId, { text: SCHOOL }, reader);
  }
  while (draft.question) {
    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
  }
  return { patientId, submissionId: draft.submissionId };
}

/** The report above, sent to a doctor. The translation can still be missing. */
async function atTheDoctor(translator: EnglishTranslator | null = broken) {
  const { patientId, submissionId } = await aFinishedDraft();
  await saveReport(patientId, submissionId, {}, translator);
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, 0.1);
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  return { patientId, submissionId, doctorId, id, startsAt: slot.startsAt };
}

const stored = async (submissionId: string) =>
  (
    await db
      .select({ cipher: symptomSubmission.englishCipher })
      .from(symptomSubmission)
      .where(eq(symptomSubmission.id, submissionId))
  )[0]!.cipher;

beforeEach(async () => {
  await resetDatabase();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("when the patient sends", () => {
  it("translates the full words and every line still in the patient's words, in one call", async () => {
    const { asked, translator } = speaks({ [COUGH]: "I have had a cough for two days" });
    const { doctorId, id, submissionId } = await atTheDoctor(translator);
    expect(asked).toEqual([{ locale: "ur", texts: [COUGH, SCHOOL] }]);
    const report = await appointmentReport(doctorId, id);
    expect(report.english[COUGH]).toBe("I have had a cough for two days");
    expect(Object.keys(report.english)).toEqual([COUGH, SCHOOL]);
    // It is about health, so it is kept encrypted like the words themselves.
    expect(await stored(submissionId)).not.toContain("cough");
  });

  it("asks for nothing that is already in English", async () => {
    const { asked, translator } = speaks({});
    const { patientId, submissionId } = await aFinishedDraft("en", "I have a cough");
    await saveReport(patientId, submissionId, {}, translator);
    expect(asked).toEqual([]);
    expect(await stored(submissionId)).toBeNull();
  });

  it("does translate Urdu letters in an English intake", async () => {
    const { asked, translator } = speaks({});
    const { patientId, submissionId } = await aFinishedDraft("en", COUGH);
    await saveReport(patientId, submissionId, {}, translator);
    expect(asked[0]!.texts).toContain(COUGH);
  });

  it("asks again only for a line that was rewritten since", async () => {
    const first = speaks({ [COUGH]: "I have had a cough for two days" });
    const { patientId, submissionId, doctorId, id } = await atTheDoctor(first.translator);
    const again = speaks({});
    await saveReport(patientId, submissionId, {}, again.translator);
    expect(again.asked).toEqual([]);
    await saveReport(patientId, submissionId, { duration: "تین دن" }, again.translator);
    expect(again.asked).toEqual([{ locale: "ur", texts: ["تین دن"] }]);
    const { english } = await appointmentReport(doctorId, id);
    expect(english[COUGH]).toBe("I have had a cough for two days");
    expect(english["تین دن"]).toBeTruthy();
    // Written over once more: the English of the words that are gone goes with them.
    await saveReport(patientId, submissionId, { duration: "چار دن" }, again.translator);
    const later = await appointmentReport(doctorId, id);
    expect(Object.keys(later.english).sort()).toEqual([COUGH, SCHOOL, "چار دن"].sort());
  });

  it("sends nothing to the service when a doctor has checked the report", async () => {
    const { patientId, submissionId, doctorId, id } = await atTheDoctor();
    await reviewReport(doctorId, id, {});
    const { asked, translator } = speaks({});
    await expect(
      saveReport(patientId, submissionId, { duration: "تین دن" }, translator),
    ).rejects.toMatchObject({ code: "already_reviewed" });
    expect(asked).toEqual([]);
  });

  it("keeps the warning from the patient's own words when the service fails", async () => {
    const { patientId, submissionId } = await aFinishedDraft();
    const edit = { duration: "سینے میں درد ہے اور سانس نہیں آ رہی" };
    const saved = await saveReport(patientId, submissionId, edit, broken);
    expect(saved.content.redFlag?.severity).toBe("emergency");
  });

  it.each([
    ["fails", broken],
    ["does not exist", null],
  ])("still sends when the translation service %s", async (_name, translator) => {
    const { patientId, submissionId } = await aFinishedDraft();
    await saveReport(patientId, submissionId, {}, translator);
    expect((await patientReport(patientId, submissionId)).status).toBe("submitted");
    expect(await stored(submissionId)).toBeNull();
  });

  it("keeps what could be translated when one text could not", async () => {
    const half: EnglishTranslator = {
      id: "half",
      toEnglish: async () => ["I have had a cough for two days", null],
    };
    const { doctorId, id } = await atTheDoctor(half);
    expect((await appointmentReport(doctorId, id)).english).toEqual({
      [COUGH]: "I have had a cough for two days",
    });
  });

  it("sends nothing to the service once the patient took back their consent", async () => {
    const { patientId, submissionId } = await aFinishedDraft();
    await withdrawConsent(patientId);
    const { asked, translator } = speaks({});
    await expect(
      saveReport(patientId, submissionId, {}, translator),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect(asked).toEqual([]);
  });

  it("leaves the patient's own summary as it is, in their words", async () => {
    const { translator } = speaks({ [COUGH]: "I have had a cough for two days" });
    const { patientId, submissionId } = await aFinishedDraft();
    const before = await patientReport(patientId, submissionId);
    await saveReport(patientId, submissionId, {}, translator);
    const after = await patientReport(patientId, submissionId);
    expect(after.content).toEqual(before.content);
    expect(JSON.stringify(after)).not.toContain("I have had a cough");
  });

  it("reads the English for warnings too", async () => {
    const { patientId, submissionId } = await aFinishedDraft();
    const { translator } = speaks({ [SCHOOL]: "I have chest pain and cannot breathe" });
    const saved = await saveReport(patientId, submissionId, {}, translator);
    expect(saved.content.redFlag?.severity).toBe("emergency");
    expect((await patientReport(patientId, submissionId)).content.redFlag).toEqual(
      saved.content.redFlag,
    );
  });

  it("does not translate more than fits in one call; the rest waits for the doctor", async () => {
    const { patientId, submissionId } = await aFinishedDraft();
    const { asked, translator } = speaks({});
    const long = Object.fromEntries(
      (await patientReport(patientId, submissionId)).content.items.map((item, index) => [
        item.slot,
        `${index} ${"کھانسی ".repeat(280)}`,
      ]),
    );
    await saveReport(patientId, submissionId, long, translator);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.texts[0]).toBe(COUGH);
    expect(asked[0]!.texts.join("").length).toBeLessThanOrEqual(12_000);
  });
});

describe("the doctor's button", () => {
  it("fills in what is missing, once", async () => {
    const { doctorId, id, submissionId } = await atTheDoctor();
    const before = await appointmentReport(doctorId, id);
    expect(before.english).toEqual({});
    const { asked, translator } = speaks({ [COUGH]: "I have had a cough for two days" });
    await translateReport(doctorId, id, translator);
    await translateReport(doctorId, id, translator);
    expect(asked).toEqual([{ locale: "ur", texts: [COUGH, SCHOOL] }]);
    const after = await appointmentReport(doctorId, id);
    expect(after.english[COUGH]).toBe("I have had a cough for two days");
    // Nothing the report says was changed, and no version was added.
    expect(after.version).toBe(before.version);
    expect(after.content).toEqual(before.content);

    const events = (await db.select().from(auditEvent)).filter(
      (event) => event.action === "report.translated",
    );
    expect(events).toMatchObject([{ actorId: doctorId, subjectId: submissionId }]);
    expect(JSON.stringify(events)).not.toMatch(/cough|کھانسی/);
  });

  it("shows a warning that only the English gives", async () => {
    const { doctorId, id } = await atTheDoctor();
    expect((await appointmentReport(doctorId, id)).content.redFlag).toBeNull();
    const { translator } = speaks({ [SCHOOL]: "I have chest pain and cannot breathe" });
    await translateReport(doctorId, id, translator);
    const { content } = await appointmentReport(doctorId, id);
    expect(content.redFlag?.severity).toBe("emergency");
    // In the doctor's list of visits as well.
    const [visit] = (await doctorAppointments(doctorId)).filter((row) => row.id === id);
    expect(visit!.redFlag?.severity).toBe("emergency");
  });

  it("says so when it did not work, and nothing is kept", async () => {
    const { doctorId, id, submissionId } = await atTheDoctor();
    const nothing: EnglishTranslator = {
      id: "nothing",
      toEnglish: async ({ texts }) => texts.map(() => null),
    };
    for (const translator of [broken, nothing, null]) {
      await expect(translateReport(doctorId, id, translator)).rejects.toMatchObject({
        code: "translation_failed",
      });
    }
    expect(await stored(submissionId)).toBeNull();
  });

  it("does not lose a line the patient sent meanwhile", async () => {
    const { doctorId, id, patientId, submissionId } = await atTheDoctor();
    const slow: EnglishTranslator = {
      id: "slow",
      toEnglish: async ({ texts }) => {
        const other = speaks({ "تین دن": "Three days" });
        await saveReport(
          patientId,
          submissionId,
          { duration: "تین دن" },
          other.translator,
        );
        return texts.map((text) => `late ${text.length}`);
      },
    };
    await translateReport(doctorId, id, slow);
    const { english } = await appointmentReport(doctorId, id);
    expect(english["تین دن"]).toBe("Three days");
    expect(english[COUGH]).toBeTruthy();
  });

  it("keeps nothing when the patient took back their consent while the service translated", async () => {
    const { doctorId, id, patientId, submissionId } = await atTheDoctor();
    const withdrawing: EnglishTranslator = {
      id: "withdrawing",
      toEnglish: async ({ texts }) => {
        await withdrawConsent(patientId);
        return texts.map((text) => `late ${text.length}`);
      },
    };
    await expect(translateReport(doctorId, id, withdrawing)).rejects.toMatchObject({
      code: "consent_withdrawn",
    });
    expect(await stored(submissionId)).toBeNull();
  });

  it("sends nothing once the patient took back their consent", async () => {
    const { doctorId, id, patientId } = await atTheDoctor();
    await withdrawConsent(patientId);
    const { asked, translator } = speaks({});
    await expect(translateReport(doctorId, id, translator)).rejects.toMatchObject({
      code: "consent_withdrawn",
    });
    expect(asked).toEqual([]);
  });

  it("is limited for each doctor, because patients need the same service", async () => {
    stopTheClock();
    const { doctorId, id } = await atTheDoctor();
    for (let press = 0; press < 20; press += 1) {
      await expect(translateReport(doctorId, id, broken)).rejects.toMatchObject({
        code: "translation_failed",
      });
    }
    const { asked, translator } = speaks({});
    await expect(translateReport(doctorId, id, translator)).rejects.toMatchObject({
      code: "translation_limit",
    });
    expect(asked).toEqual([]);
  });

  it("is not for a doctor who cannot open the report", async () => {
    const { id, doctorId } = await atTheDoctor();
    const { asked, translator } = speaks({});
    await expect(
      translateReport(await anApprovedDoctor(), id, translator),
    ).rejects.toMatchObject({ code: "not_found" });
    for (const status of ["missed", "cancelled"] as const) {
      await db.update(appointment).set({ status }).where(eq(appointment.id, id));
      await expect(translateReport(doctorId, id, translator)).rejects.toMatchObject({
        code: "not_found",
      });
    }
    expect(asked).toEqual([]);
  });
});

describe("in the patient's history", () => {
  async function aPastVisit() {
    const visit = await atTheDoctor();
    await reviewReport(visit.doctorId, visit.id, {});
    await finishConsultation(visit.doctorId, visit.id, { notes: "Rest" }, visit.startsAt);
    const nextDoctor = await anApprovedDoctor();
    const slot = await aSlot(nextDoctor, 48);
    return {
      ...visit,
      nextDoctor,
      book: () => bookAppointment(visit.patientId, { slotId: slot.id }),
    };
  }

  it("a doctor reads the English, and can ask for it, while the record is shared", async () => {
    const { id, patientId, nextDoctor, book } = await aPastVisit();
    const { translator } = speaks({ [COUGH]: "I have had a cough for two days" });
    const refused = { code: "not_found" };
    // Not before this doctor holds a visit of their own.
    await expect(translateReport(nextDoctor, id, translator)).rejects.toMatchObject(
      refused,
    );
    await book();
    await translateReport(nextDoctor, id, translator);
    const [entry] = (await patientHistory(nextDoctor, patientId)).records;
    expect(entry!.english[COUGH]).toBe("I have had a cough for two days");
    // And not after the patient stopped sharing.
    await withdrawConsent(patientId);
    await expect(translateReport(nextDoctor, id, translator)).rejects.toMatchObject(
      refused,
    );
  });

  it("another doctor's report closes again when this doctor's visit has ended", async () => {
    const { id, nextDoctor, book } = await aPastVisit();
    const booked = await book();
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() - 2 * 60 * 60 * 1000) })
      .where(eq(appointment.id, booked.id));
    await expect(
      translateReport(nextDoctor, id, speaks({}).translator),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("another doctor's report closes when this doctor completes their visit", async () => {
    const { id, nextDoctor, book } = await aPastVisit();
    const booked = await book();
    await db
      .update(appointment)
      .set({ startsAt: new Date() })
      .where(eq(appointment.id, booked.id));
    const { translator } = speaks({ [COUGH]: "I have had a cough for two days" });
    await translateReport(nextDoctor, id, translator);
    await finishConsultation(nextDoctor, booked.id, { notes: "Rest" });
    await expect(translateReport(nextDoctor, id, translator)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("another doctor's report stays closed until that doctor has checked it", async () => {
    const { id, nextDoctor, book } = await aPastVisit();
    await book();
    await db.update(appointment).set({ reviewedAt: null }).where(eq(appointment.id, id));
    await expect(
      translateReport(nextDoctor, id, speaks({}).translator),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

it("goes with the intake when that is removed", async () => {
  const { patientId, submissionId } = await aFinishedDraft();
  await saveReport(patientId, submissionId, {}, speaks({}).translator);
  expect(await stored(submissionId)).toBeTruthy();
  await removeDraft(patientId, submissionId);
  expect(await db.select().from(symptomSubmission)).toEqual([]);
  expect(await db.select().from(reportVersion)).toEqual([]);
});
