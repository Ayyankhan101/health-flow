/** Each doctor can ask their own patients their own questions, in their own words. */
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { auditEvent, doctorQuestionSet, symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  LOCALES,
  SPECIALTY_QUESTIONS,
  type DoctorQuestion,
} from "@/packages/clinical-protocol";
import type { ExtractionRequest, LlmProvider, QuestionTranslator } from "@/packages/llm";
import { attachReport, bookAppointment } from "../appointments";
import { grantConsent } from "../consent";
import {
  answerFollowUp,
  changeAnswer,
  currentDraft,
  startIntake,
  type Draft,
} from "../intake";
import {
  doctorQuestions,
  resetQuestions,
  saveQuestions,
  translateQuestion,
} from "../questions";
import { readAloud } from "../read-aloud";
import { patientReport, saveReport } from "../reports";
import { appointmentReport, reviewReport } from "../review";
import { aPatient, aPendingDoctor, aSlot, anApprovedDoctor } from "./fixtures";

const SMOKE = {
  en: "Do you smoke?",
  ur: "کیا آپ سگریٹ پیتے ہیں؟",
  roman_ur: "Kya aap cigarette peete hain?",
  ps: "ایا تاسو سګرټ څکوئ؟",
};
const TEA = {
  en: "How much tea do you drink?",
  ur: "آپ کتنی چائے پیتے ہیں؟",
  roman_ur: "Aap kitni chai peete hain?",
  ps: "څومره چای څښئ؟",
};
const DENTIST = SPECIALTY_QUESTIONS.find(
  (set) => set.specialty === "Dentist",
)!.questions.map((question) => question.key);
const LIST = [{ text: SMOKE }, { key: "dent_gums_bleed" }, { key: "allergies" }];

const aDentist = () => anApprovedDoctor({ specialty: "Dentist" });

async function aConsentingPatient() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

/** A patient who booked this doctor and has just told the main problem. */
async function anIntakeFor(
  doctorId: string,
  options: { locale?: string; provider?: LlmProvider; hours?: number } = {},
) {
  const patientId = await aConsentingPatient();
  const visit = await bookAppointment(patientId, {
    slotId: (await aSlot(doctorId, options.hours)).id,
  });
  const draft = await startIntake(
    patientId,
    {
      description: "My tooth hurts.",
      locale: options.locale ?? "en",
      appointmentId: visit.id,
    },
    options.provider,
  );
  return { patientId, visitId: visit.id, draft };
}

/** Answers every question with its own name; returns the questions in order. */
async function answerAll(patientId: string, first: Draft) {
  const asked: string[] = [];
  let draft = first;
  while (draft.question) {
    const { slot } = draft.question;
    asked.push(slot);
    draft = await answerFollowUp(patientId, draft.submissionId, {
      text: `about ${slot}`,
    });
  }
  return { asked, draft };
}

const events = async (action: string) =>
  (await db.select().from(auditEvent)).filter((event) => event.action === action);

beforeEach(async () => {
  await resetDatabase();
});

describe("a patient of a doctor with their own questions", () => {
  it("is asked these, in the doctor's order and words, and none of the field's others", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId, draft } = await anIntakeFor(doctorId);
    expect(draft.question).toMatchObject({ slot: "own_1", text: SMOKE });
    expect(draft.progress).toEqual({ number: 1, total: 3 });
    const { asked, draft: done } = await answerAll(patientId, draft);
    expect(asked).toEqual(["own_1", "dent_gums_bleed", "allergies"]);

    const { content } = await patientReport(patientId, done.submissionId);
    const slots = content.items.map((item) => item.slot);
    expect(slots).toContain("own_1");
    // Left out by the doctor, so neither asked nor listed as missing.
    expect(slots).not.toContain("dent_where");
    // A common line the doctor did not pick is not asked, and says so.
    expect(content.items.find((item) => item.slot === "severity")).toMatchObject({
      value: null,
      asked: false,
    });
  });

  it("changes nothing for another doctor's patient, or for one without a booking", async () => {
    await saveQuestions(await aDentist(), LIST);
    const other = await anIntakeFor(await aDentist());
    expect((await answerAll(other.patientId, other.draft)).asked).toEqual(DENTIST);

    const patientId = await aConsentingPatient();
    const alone = await startIntake(patientId, {
      description: "My tooth hurts.",
      locale: "en",
      specialty: "Dentist",
    });
    expect((await answerAll(patientId, alone)).asked).toEqual(DENTIST);
  });

  it("keeps the questions they began with when the doctor changes the list meanwhile", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId } = await anIntakeFor(doctorId);
    await saveQuestions(doctorId, [{ text: TEA }]);
    expect((await currentDraft(patientId))?.question?.text).toEqual(SMOKE);
    await resetQuestions(doctorId);
    const { asked } = await answerAll(patientId, (await currentDraft(patientId))!);
    expect(asked).toEqual(["own_1", "dent_gums_bleed", "allergies"]);

    // And one who began before the doctor had a list keeps the standard ones.
    const early = await anIntakeFor(doctorId, { hours: 48 });
    await saveQuestions(doctorId, LIST);
    expect((await answerAll(early.patientId, early.draft)).asked).toEqual(DENTIST);
  });

  it("keeps them when the patient rewrites the first words on a page without the booking", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId, draft } = await anIntakeFor(doctorId);
    const again = (specialty: string, replaces: string) =>
      startIntake(patientId, {
        description: "My tooth hurts a lot.",
        locale: "en",
        specialty,
        replaces,
      });
    const rewritten = await again("Dentist", draft.submissionId);
    expect(rewritten.question).toMatchObject({ slot: "own_1", text: SMOKE });

    // The answer got lost on the way, so the page still names the draft before.
    const retried = await again("Dentist", draft.submissionId);
    expect(retried.question).toMatchObject({ slot: "own_1", text: SMOKE });

    // Another patient's draft lends nobody its questions.
    const stranger = await aConsentingPatient();
    const theirs = await startIntake(stranger, {
      description: "My tooth hurts.",
      locale: "en",
      specialty: "Dentist",
      replaces: retried.submissionId,
    });
    expect((await answerAll(stranger, theirs)).asked).toEqual(DENTIST);

    // Another type of doctor is another set of questions.
    const other = await again("Cardiologist", retried.submissionId);
    expect((await answerAll(patientId, other)).asked).not.toContain("own_1");
  });

  it("the answer stands under the question that was asked, also after the doctor replaced it", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId, visitId, draft } = await anIntakeFor(doctorId);
    expect(draft.summary.questionTexts).toEqual({ own_1: SMOKE });
    const { submissionId } = (await answerAll(patientId, draft)).draft;
    await saveReport(patientId, submissionId, {});
    await attachReport(patientId, visitId, submissionId);
    await saveQuestions(doctorId, [{ text: TEA }]);

    const answer = { value: "about own_1", quote: "about own_1" };
    const mine = (await patientReport(patientId, submissionId)).content;
    expect(mine.questionTexts).toEqual({ own_1: SMOKE });
    expect(mine.items.find((item) => item.slot === "own_1")).toMatchObject(answer);
    const read = (await appointmentReport(doctorId, visitId)).content;
    expect(read.questionTexts).toEqual({ own_1: SMOKE });
    expect(read.items.find((item) => item.slot === "own_1")).toMatchObject(answer);

    await reviewReport(
      doctorId,
      visitId,
      { own_1: "Ten a day" },
      { own_1: "Asked again" },
    );
    const checked = (await appointmentReport(doctorId, visitId)).content;
    expect(checked.questionTexts).toEqual({ own_1: SMOKE });
    expect(checked.items.find((item) => item.slot === "own_1")).toMatchObject({
      value: "Ten a day",
      by: "doctor",
    });
  });

  it("a report without own questions carries no texts", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, [{ key: "allergies" }]);
    const { draft } = await anIntakeFor(doctorId);
    expect(draft.summary).not.toHaveProperty("questionTexts");
  });

  it("can change the answer before sending", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId, draft } = await anIntakeFor(doctorId);
    const done = (await answerAll(patientId, draft)).draft;
    const open = await changeAnswer(patientId, done.submissionId, "own_1");
    expect(open.question).toMatchObject({ slot: "own_1", text: SMOKE });
    const again = await answerFollowUp(patientId, done.submissionId, { text: "never" });
    expect(again.status).toBe("ready");
    expect(again.summary.items.find((item) => item.slot === "own_1")).toMatchObject({
      quote: "never",
    });
  });

  it("the AI is told what the question asks, and can file the answer in English", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const requests: ExtractionRequest[] = [];
    const reader: LlmProvider = {
      id: "stub",
      extract: async (request) => {
        requests.push(request);
        return request.question.slot === "own_1"
          ? {
              intent: "answer",
              answered: true,
              updates: [
                { slot: "own_1", value: "Ten a day", quote: "دن میں دس" },
                {
                  slot: "current_medicines",
                  value: "Panadol",
                  quote: "پیناڈول لیتا ہوں",
                },
              ],
            }
          : { intent: "answer", updates: [] };
      },
    };
    const { patientId, draft } = await anIntakeFor(doctorId, {
      locale: "ur",
      provider: reader,
    });
    const next = await answerFollowUp(
      patientId,
      draft.submissionId,
      { text: "دن میں دس، اور پیناڈول لیتا ہوں" },
      reader,
    );
    expect(requests.at(-1)!.question.text).toBe(SMOKE.ur);
    expect(requests.at(-1)!.allowedSlots).toContainEqual(
      expect.objectContaining({ key: "own_1", asks: SMOKE.en }),
    );
    const line = (slot: string) =>
      next.summary.items.find((item) => item.slot === slot)?.value;
    expect(line("own_1")).toBe("Ten a day");
    expect(line("current_medicines")).toBe("Panadol");
  });

  it("hears the doctor's own question read aloud", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const { patientId, draft } = await anIntakeFor(doctorId, { locale: "roman_ur" });
    const voice = { id: "stub-own", speak: vi.fn(async () => new Uint8Array([7])) };
    await readAloud(
      patientId,
      { locale: "roman_ur", draft: draft.submissionId, question: draft.question!.id },
      voice,
    );
    expect(voice.speak.mock.calls).toEqual([[{ text: SMOKE.ur, locale: "roman_ur" }]]);
  });
});

describe("the list a doctor sees", () => {
  it("is the standard one of their field until they change it", async () => {
    const doctorId = await aDentist();
    const seen = await doctorQuestions(doctorId);
    expect(seen.own).toBe(false);
    expect(seen.questions.map((question) => question.key)).toEqual(DENTIST);
    expect(seen.ready.map((question) => question.key)).toEqual(
      expect.arrayContaining([...DENTIST, "allergies", "duration"]),
    );
  });

  it("is their own after that, and the standard one again when they want it back", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, LIST);
    const seen = await doctorQuestions(doctorId);
    expect(seen.own).toBe(true);
    expect(seen.questions.map(({ key, text }) => [key, text.en])).toEqual([
      ["own_1", SMOKE.en],
      ["dent_gums_bleed", expect.stringContaining("gums")],
      ["allergies", expect.any(String)],
    ]);
    await resetQuestions(doctorId);
    expect(await doctorQuestions(doctorId)).toMatchObject({ own: false });
    expect(await db.select().from(doctorQuestionSet)).toEqual([]);
  });

  it("leaves out a question that is gone since, and never ends up empty", async () => {
    const doctorId = await aDentist();
    const store = (questions: unknown[]) =>
      db
        .update(doctorQuestionSet)
        .set({ questions: questions as DoctorQuestion[] })
        .where(eq(doctorQuestionSet.doctorId, doctorId));
    await saveQuestions(doctorId, LIST);
    await store([{ key: "dent_gone" }, { key: "allergies" }]);
    const some = await doctorQuestions(doctorId);
    expect(some.questions.map((question) => question.key)).toEqual(["allergies"]);
    await store([{ key: "dent_gone" }]);
    const none = await doctorQuestions(doctorId);
    expect(none).toMatchObject({ own: false });
    expect(none.questions.map((question) => question.key)).toEqual(DENTIST);
    const { patientId, draft } = await anIntakeFor(doctorId);
    expect((await answerAll(patientId, draft)).asked).toEqual(DENTIST);
  });
});

describe("saving the list", () => {
  it("numbers the doctor's own questions by their place, whatever the browser sends", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, [
      { key: "own_5", text: { ...SMOKE, en: "  Do you smoke?  " } },
      { key: "allergies" },
      { key: "dent_where", text: TEA },
    ]);
    const { questions } = await doctorQuestions(doctorId);
    expect(questions.map(({ key, text }) => [key, text.en])).toEqual([
      ["own_1", "Do you smoke?"],
      ["allergies", expect.any(String)],
      ["own_2", TEA.en],
    ]);
  });

  const without = (locale: keyof typeof SMOKE) => ({ ...SMOKE, [locale]: undefined });
  it.each([
    ["nothing at all", [], "no_questions"],
    ["no list", "text", "no_questions"],
    [
      "six questions",
      [...DENTIST, "allergies"].map((key) => ({ key })),
      "too_many_questions",
    ],
    ["a question nobody knows", [{ key: "dent_gone" }], "unknown_question"],
    ["another field's question", [{ key: "gyn_last_period" }], "unknown_question"],
    ["the main problem", [{ key: "chief_complaint" }], "unknown_question"],
    ["an own one without words", [{ key: "own_1" }], "unknown_question"],
    ["something else", [null], "unknown_question"],
    ["a language missing", [{ text: without("ps") }], "question_language_missing"],
    ["an empty language", [{ text: { ...SMOKE, ur: " " } }], "question_language_missing"],
    ["a long text", [{ text: { ...SMOKE, en: "a".repeat(201) } }], "question_too_long"],
    ["two lines", [{ text: { ...SMOKE, en: "Smoke?\nYes?" } }], "question_line_break"],
    ["English as Urdu", [{ text: { ...SMOKE, ur: SMOKE.en } }], "question_wrong_letters"],
    [
      "the same ready one twice",
      [{ key: "allergies" }, { key: "allergies" }],
      "question_twice",
    ],
    [
      "the same words twice",
      [{ text: SMOKE }, { text: { ...TEA, en: "do you SMOKE" } }],
      "question_twice",
    ],
    [
      "an illness",
      [{ text: { ...SMOKE, en: "Do you have a thyroid problem?" } }],
      "question_names_illness",
    ],
    [
      "an illness in Urdu only",
      [{ text: { ...SMOKE, ur: "کیا آپ کو دمہ ہے؟" } }],
      "question_names_illness",
    ],
    [
      "an illness in Pashto only",
      [{ text: { ...SMOKE, ps: "ایا تاسو سرطان لرئ؟" } }],
      "question_names_illness",
    ],
    [
      "a medicine in one language only",
      [{ text: { ...SMOKE, roman_ur: "Kya aap insulin lete hain?" } }],
      "question_names_illness",
    ],
  ])("refuses %s", async (_name, list, code) => {
    const doctorId = await aDentist();
    await expect(saveQuestions(doctorId, list)).rejects.toMatchObject({ code });
    expect(await db.select().from(doctorQuestionSet)).toEqual([]);
    expect(await events("doctor.questions_updated")).toEqual([]);
  });

  it("refuses words of their own that a ready one in the list has already", async () => {
    const doctorId = await aDentist();
    const { ready } = await doctorQuestions(doctorId);
    const allergies = ready.find((question) => question.key === "allergies")!;
    await expect(
      saveQuestions(doctorId, [{ key: "allergies" }, { text: allergies.text }]),
    ).rejects.toMatchObject({ code: "question_twice" });
  });

  it("is only for an approved doctor", async () => {
    const pending = await aPendingDoctor({ specialty: "Dentist" });
    const refused = { code: "doctor_not_approved", status: 403 };
    await expect(saveQuestions(pending, LIST)).rejects.toMatchObject(refused);
    await expect(resetQuestions(pending)).rejects.toMatchObject(refused);
    const { translator, asked } = translates();
    await expect(
      translateQuestion(pending, { text: SMOKE.en, from: "en" }, translator),
    ).rejects.toMatchObject(refused);
    expect(asked).toEqual([]);
  });

  it("touches only the doctor's own list", async () => {
    const [one, two] = [await aDentist(), await aDentist()];
    await saveQuestions(one, LIST);
    await saveQuestions(two, [{ text: TEA }]);
    await resetQuestions(two);
    expect((await doctorQuestions(one)).questions).toHaveLength(3);
  });

  it("leaves a trace of who changed it and what came from the AI, without the words", async () => {
    const doctorId = await aDentist();
    await saveQuestions(doctorId, [
      { text: SMOKE, translated: ["ur", "ps", "xx"] },
      { text: TEA, translated: ["ps"] },
      { key: "allergies" },
    ]);
    await resetQuestions(doctorId);
    await resetQuestions(doctorId);
    const [first, second, ...more] = await events("doctor.questions_updated");
    expect(more).toEqual([]);
    expect(first).toMatchObject({
      actorType: "doctor",
      actorId: doctorId,
      metadata: {
        own: 2,
        ready: 1,
        translated: ["ur", "ps"],
        sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    });
    expect(second).toMatchObject({ actorId: doctorId, metadata: { standard: true } });
    expect(JSON.stringify([first, second])).not.toContain("smoke");
  });
});

/** Translates into fixed texts, and remembers what it was asked. */
function translates(names: string | null = null, text = SMOKE) {
  const asked: { text: string; from: string }[] = [];
  const translator: QuestionTranslator = {
    id: "stub",
    translate: async (request) => {
      asked.push(request);
      return { text: { ...text, [request.from]: request.text }, names };
    },
  };
  return { asked, translator };
}

describe("translating a question", () => {
  it("gives all four languages and saves nothing", async () => {
    const doctorId = await aDentist();
    const { translator, asked } = translates();
    const made = await translateQuestion(
      doctorId,
      { text: " Do you smoke? ", from: "en" },
      translator,
    );
    expect(made).toEqual({ text: SMOKE });
    expect(asked).toEqual([{ text: "Do you smoke?", from: "en" }]);
    expect((await doctorQuestions(doctorId)).own).toBe(false);
  });

  it.each([
    ["no language", { text: SMOKE.en, from: "xx" }, "invalid_locale"],
    ["no words", { text: " ", from: "en" }, "question_language_missing"],
    ["a long text", { text: "a".repeat(201), from: "en" }, "question_too_long"],
    ["the wrong letters", { text: SMOKE.ur, from: "en" }, "question_wrong_letters"],
    [
      "an illness",
      { text: "Do you have diabetes?", from: "en" },
      "question_names_illness",
    ],
  ])("refuses %s before it asks the service", async (_name, input, code) => {
    const { translator, asked } = translates();
    await expect(
      translateQuestion(await aDentist(), input, translator),
    ).rejects.toMatchObject({ code });
    expect(asked).toEqual([]);
  });

  it("refuses an illness or a medicine that only the service, or its reply, names", async () => {
    const doctorId = await aDentist();
    const input = { text: "Do you have gout?", from: "en" };
    const refused = { code: "question_names_illness" };
    await expect(
      translateQuestion(doctorId, input, translates("gout").translator),
    ).rejects.toMatchObject(refused);
    const added = translates(null, { ...SMOKE, roman_ur: "Kya aap ko diabetes hai?" });
    await expect(
      translateQuestion(doctorId, input, added.translator),
    ).rejects.toMatchObject(refused);
  });

  it("says so when it did not work, or there is no service", async () => {
    const doctorId = await aDentist();
    const input = { text: SMOKE.en, from: "en" };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: QuestionTranslator = {
      id: "broken",
      translate: async () => {
        throw new Error("Groq request failed (429)");
      },
    };
    await expect(translateQuestion(doctorId, input, broken)).rejects.toMatchObject({
      code: "translation_failed",
      status: 502,
    });
    await expect(translateQuestion(doctorId, input, null)).rejects.toMatchObject({
      code: "translation_failed",
      status: 503,
    });
    expect(log.mock.calls.flat().join(" ")).toContain("429");
    log.mockRestore();
  });

  it("is limited for each doctor and for all of them, because patients need the service", async () => {
    const input = { text: SMOKE.en, from: "en" };
    const press = async (doctorId: string, times: number) => {
      for (let count = 0; count < times; count += 1)
        await translateQuestion(doctorId, input, translates().translator);
    };
    const [one, two, three] = [await aDentist(), await aDentist(), await aDentist()];
    await press(one, 10);
    const refused = { code: "no_translations_left", status: 429 };
    const { translator, asked } = translates();
    await expect(translateQuestion(one, input, translator)).rejects.toMatchObject(
      refused,
    );
    await press(two, 10);
    await expect(translateQuestion(three, input, translator)).rejects.toMatchObject(
      refused,
    );
    expect(asked).toEqual([]);
  });
});

it("an intake keeps a copy of the doctor's list, ready ones by name only", async () => {
  const doctorId = await aDentist();
  await saveQuestions(doctorId, LIST);
  const { draft } = await anIntakeFor(doctorId);
  const [row] = await db
    .select({ questions: symptomSubmission.questions })
    .from(symptomSubmission)
    .where(eq(symptomSubmission.id, draft.submissionId));
  expect(row!.questions).toEqual([
    { key: "own_1", text: SMOKE },
    { key: "dent_gums_bleed" },
    { key: "allergies" },
  ]);
  for (const locale of LOCALES) expect(draft.question!.text[locale]).toBe(SMOKE[locale]);
});
