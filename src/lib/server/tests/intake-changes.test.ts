/** What a patient can fix or remove before a doctor has their answers. */
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import {
  auditEvent,
  reportVersion,
  slotValue,
  symptomSubmission,
  utterance,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import type { ExtractionResult } from "@/packages/clinical-protocol";
import { ExactAnswerLlmProvider, type LlmProvider } from "@/packages/llm";
import { attachReport, bookAppointment, cancelAppointment } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import {
  answerFollowUp,
  changeAnswer,
  removeDraft,
  startIntake,
  type Draft,
} from "../intake";
import { patientReport, saveReport } from "../reports";
import {
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  overlapping,
} from "./fixtures";

type Updates = ExtractionResult["updates"];

/** A model that reads the turns as told, behind the same guard as the real one. */
function reads(...turns: Updates[]): LlmProvider {
  let turn = 0;
  return new ExactAnswerLlmProvider({
    id: "stub",
    extract: async () => ({ intent: "answer", updates: turns[turn++] ?? [] }),
  });
}

const COMPLAINT = "My head hurts badly.";
const COMPLAINT_READ: Updates = [
  { slot: "chief_complaint", value: "Bad headache", quote: "My head hurts badly" },
];
/** Everything the common questions ask, so the draft is ready at once. */
const COMPLETE =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

const line = (draft: Draft, slot: string) =>
  draft.summary.items.find((entry) => entry.slot === slot);

async function aPatientWhoConsented() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

const begin = (patientId: string, description: string, model?: LlmProvider) =>
  startIntake(patientId, { description, locale: "en" }, model);

const versionsOf = (submissionId: string) =>
  db.select().from(reportVersion).where(eq(reportVersion.submissionId, submissionId));

/** Every row that holds something the patient said in this draft. */
async function rowsOf(submissionId: string) {
  return {
    submissions: await db.$count(
      symptomSubmission,
      eq(symptomSubmission.id, submissionId),
    ),
    utterances: await db.$count(utterance, eq(utterance.submissionId, submissionId)),
    answers: await db.$count(slotValue, eq(slotValue.submissionId, submissionId)),
    versions: await db.$count(
      reportVersion,
      eq(reportVersion.submissionId, submissionId),
    ),
  };
}
const NOTHING = { submissions: 0, utterances: 0, answers: 0, versions: 0 };

beforeEach(async () => {
  await resetDatabase();
});

describe("changing an answer before it is saved", () => {
  it("asks that question again without the old words, and later answers still save", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(
      COMPLAINT_READ,
      [{ slot: "duration", value: "2 weeks", quote: "two weeks" }],
      [{ slot: "severity", value: 6, quote: "6" }],
      [{ slot: "duration", value: "3 weeks", quote: "three weeks" }],
      [{ slot: "current_medicines", value: "None", quote: "none" }],
    );
    const { submissionId } = await begin(patientId, COMPLAINT, model);
    const say = (text: string) =>
      answerFollowUp(patientId, submissionId, { text }, model);
    await say("two weeks");
    expect((await say("6")).question?.slot).toBe("current_medicines");

    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(reopened.question?.slot).toBe("duration");
    expect(reopened.askedAgain).toBe(false);
    expect(line(reopened, "duration")?.status).toBe("not_provided");
    expect(line(reopened, "severity")?.value).toBe("6 / 10");
    expect(reopened.summary.originalWords).toEqual([COMPLAINT, "6"]);

    expect((await say("three weeks")).question?.slot).toBe("current_medicines");
    const last = await say("none");
    expect(last.summary.originalWords).toEqual([COMPLAINT, "6", "three weeks", "none"]);
    expect(line(last, "duration")?.quote).toBe("three weeks");
  });

  it("keeps the first description when the answer came from it", async () => {
    const patientId = await aPatientWhoConsented();
    const draft = await begin(patientId, COMPLETE);
    const reopened = await changeAnswer(patientId, draft.submissionId, "duration");
    expect(reopened.question?.slot).toBe("duration");
    expect(reopened.summary.originalWords).toEqual([COMPLETE]);
    expect(line(reopened, "severity")?.value).toBe("3 / 10");
  });

  it("also forgets what else those words filled, and asks for it", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(
      COMPLAINT_READ,
      [
        { slot: "duration", value: "2 weeks", quote: "two weeks" },
        { slot: "severity", value: 6, quote: "6" },
      ],
      [{ slot: "duration", value: "3 weeks", quote: "three weeks" }],
    );
    const { submissionId } = await begin(patientId, COMPLAINT, model);
    await answerFollowUp(patientId, submissionId, { text: "two weeks, 6" }, model);
    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(line(reopened, "severity")?.status).toBe("not_provided");
    expect(reopened.summary.originalWords).toEqual([COMPLAINT]);
    const next = await answerFollowUp(
      patientId,
      submissionId,
      { text: "three weeks" },
      model,
    );
    expect(next.question?.slot).toBe("severity");
  });

  it("keeps a symptom the same words mentioned, because nothing would ask for it", async () => {
    const patientId = await aPatientWhoConsented();
    const words = "two weeks, and I vomit at night";
    const model = reads(
      COMPLAINT_READ,
      [
        { slot: "duration", value: "2 weeks", quote: "two weeks" },
        { slot: "associated_symptoms", value: "Vomiting at night", quote: words },
      ],
      [{ slot: "duration", value: "3 weeks", quote: "three weeks" }],
    );
    const { submissionId } = await begin(patientId, COMPLAINT, model);
    await answerFollowUp(patientId, submissionId, { text: words }, model);

    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(line(reopened, "duration")?.status).toBe("not_provided");
    expect(line(reopened, "associated_symptoms")?.value).toBe("Vomiting at night");
    expect(reopened.summary.originalWords).toEqual([COMPLAINT, words]);

    // Once that line is changed as well, nothing rests on the words any more.
    await answerFollowUp(patientId, submissionId, { text: "three weeks" }, model);
    const both = await changeAnswer(patientId, submissionId, "associated_symptoms");
    expect(both.summary.originalWords).toEqual([COMPLAINT, "three weeks"]);
  });

  it("starts the question afresh when it had been asked twice", async () => {
    const patientId = await aPatientWhoConsented();
    const sweat: Updates = [
      { slot: "associated_symptoms", value: "Sweating", quote: "I sweat" },
    ];
    const model = reads(COMPLAINT_READ, sweat, [], sweat);
    const { submissionId } = await begin(patientId, COMPLAINT, model);
    const say = (text: string) =>
      answerFollowUp(patientId, submissionId, { text }, model);
    expect((await say("I sweat at night")).askedAgain).toBe(true);
    await say("since the wedding");

    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(reopened.askedAgain).toBe(false);
    // The first try still holds up another line, so only the second is gone.
    expect(reopened.summary.originalWords).toEqual([COMPLAINT, "I sweat at night"]);
    expect((await say("I sweat a lot")).askedAgain).toBe(true);
  });

  it("reopens a skipped question", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await begin(patientId, "I have a cough");
    await answerFollowUp(patientId, submissionId, { skip: true });
    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(reopened.question?.slot).toBe("duration");
  });

  it("leaves no summary made from the old words of a finished draft", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await begin(
      patientId,
      "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies.",
    );
    const said = "I saw one yesterday in Kohat";
    expect((await answerFollowUp(patientId, submissionId, { text: said })).status).toBe(
      "ready",
    );

    const reopened = await changeAnswer(patientId, submissionId, "prior_consultation");
    expect(reopened.status).toBe("in_progress");
    expect(await versionsOf(submissionId)).toEqual([]);

    const done = await answerFollowUp(patientId, submissionId, { text: "No, not yet" });
    expect(done.status).toBe("ready");
    const report = await patientReport(patientId, submissionId);
    expect(JSON.stringify(report.content)).not.toContain("Kohat");
  });

  it("keeps a warning that was already raised", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await begin(patientId, "I have a cough");
    const warned = await answerFollowUp(patientId, submissionId, {
      text: "two days, with severe chest pain and I cannot breathe",
    });
    expect(warned.redFlag?.severity).toBe("emergency");
    const reopened = await changeAnswer(patientId, submissionId, "duration");
    expect(reopened.redFlag).toEqual(warned.redFlag);
    const after = await answerFollowUp(patientId, submissionId, { text: "two days" });
    expect(after.redFlag).toEqual(warned.redFlag);
    expect(after.status).toBe("ready");
  });

  it("counts a line that is only noted, never asked, as one more question", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads([
      { slot: "chief_complaint", value: "Cough", quote: "a cough" },
      { slot: "duration", value: "2 days", quote: "2 days" },
      { slot: "severity", value: 3, quote: "3" },
      { slot: "current_medicines", value: "None", quote: "no medicine" },
      { slot: "allergies", value: "None", quote: "no allergy" },
      { slot: "prior_consultation", value: "No", quote: "no doctor" },
      { slot: "associated_symptoms", value: "Sweating", quote: "I sweat" },
    ]);
    const text = "a cough, 2 days, 3, no medicine, no allergy, no doctor, I sweat";
    const { submissionId, status } = await begin(patientId, text, model);
    expect(status).toBe("ready");
    const reopened = await changeAnswer(patientId, submissionId, "associated_symptoms");
    expect(reopened.progress).toEqual({ number: 1, total: 1 });
  });

  it("is not undone by a reply still on its way from another tab", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await begin(patientId, "I have a cough");
    await answerFollowUp(patientId, submissionId, { text: "two weeks" });
    const slow: LlmProvider = {
      id: "slow",
      extract: async () => {
        await changeAnswer(patientId, submissionId, "duration");
        await answerFollowUp(patientId, submissionId, { text: "three weeks" });
        return { intent: "answer", updates: [] };
      },
    };
    await expect(
      answerFollowUp(patientId, submissionId, { text: "6" }, slow),
    ).rejects.toMatchObject({ code: "stale_question" });
    const words = await answerFollowUp(patientId, submissionId, { text: "6" });
    expect(line(words, "duration")?.quote).toBe("three weeks");
  });

  it("does not file a reply under another question than the one it was given to", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId, question } = await begin(patientId, "I have a cough");
    const inOldTab = question!.id;
    await answerFollowUp(patientId, submissionId, {
      text: "two weeks",
      question: inOldTab,
    });
    const before = await rowsOf(submissionId);
    for (const reply of [{ text: "three weeks" }, { skip: true }]) {
      await expect(
        answerFollowUp(patientId, submissionId, { ...reply, question: inOldTab }),
      ).rejects.toMatchObject({ code: "stale_question" });
    }
    expect(await rowsOf(submissionId)).toEqual(before);
  });

  it("is refused once saved, for the main problem, and for anyone else", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await begin(patientId, COMPLETE);
    await expect(
      changeAnswer(patientId, submissionId, "chief_complaint"),
    ).rejects.toMatchObject({ code: "invalid_field" });
    await expect(
      changeAnswer(await aPatientWhoConsented(), submissionId, "duration"),
    ).rejects.toMatchObject({ code: "not_found" });

    await saveReport(patientId, submissionId, { duration: "5 days" });
    await expect(changeAnswer(patientId, submissionId, "duration")).rejects.toMatchObject(
      {
        code: "already_saved",
      },
    );
    const { content } = await patientReport(patientId, submissionId);
    expect(content.items.find((item) => item.slot === "duration")?.value).toBe("5 days");
  });
});

describe("editing the first words", () => {
  it("leaves nothing of the draft they replace", async () => {
    const patientId = await aPatientWhoConsented();
    const old = await begin(patientId, COMPLETE);
    const fresh = await startIntake(patientId, {
      description: "I have a headache",
      locale: "en",
      replaces: old.submissionId,
    });
    expect(await rowsOf(old.submissionId)).toEqual(NOTHING);
    expect(fresh.summary.originalWords).toEqual(["I have a headache"]);
  });

  it("keeps a warning the old words raised, and passes on the more serious one", async () => {
    const patientId = await aPatientWhoConsented();
    const rewrite = (description: string, replaces: string) =>
      startIntake(patientId, { description, locale: "en", replaces });
    const urgent = await begin(patientId, "I have a very high fever");
    expect(urgent.redFlag?.severity).toBe("urgent");
    const still = await rewrite("I have a cough", urgent.submissionId);
    expect(still.redFlag).toEqual(urgent.redFlag);
    expect(still.status).toBe("in_progress");

    const worse = await rewrite("I have chest pain", still.submissionId);
    expect(worse.redFlag?.ruleId).toBe("chest_pain");
    const last = await rewrite("I have a very high fever", worse.submissionId);
    expect(last.redFlag).toEqual(worse.redFlag);
    expect(last.status).toBe("ready");
    expect(last.summary.redFlag).toEqual(worse.redFlag);

    // Removing the draft is how a patient starts without it.
    await removeDraft(patientId, last.submissionId);
    expect((await begin(patientId, "I have a cough")).redFlag).toBeNull();
  });

  it("keeps the warning when another tab had already rewritten the words", async () => {
    const patientId = await aPatientWhoConsented();
    const rewrite = (description: string, replaces: string) =>
      startIntake(patientId, { description, locale: "en", replaces });
    const inBothTabs = await begin(patientId, "I have chest pain");
    await rewrite("I have a cough", inBothTabs.submissionId);
    const last = await rewrite("I have a cold", inBothTabs.submissionId);
    expect(last.redFlag).toEqual(inBothTabs.redFlag);
  });

  it("does not remove answers that were saved meanwhile, or another patient's", async () => {
    const patientId = await aPatientWhoConsented();
    const saved = await aSubmittedReport(patientId);
    const other = await begin(await aPatientWhoConsented(), COMPLETE);
    for (const replaces of [saved, other.submissionId, "not-an-id"]) {
      await startIntake(patientId, { description: "a cough", locale: "en", replaces });
    }
    expect((await rowsOf(saved)).submissions).toBe(1);
    expect((await rowsOf(other.submissionId)).submissions).toBe(1);
  });
});

describe("removing answers no doctor has", () => {
  it("deletes every word, answer and summary, and records only that it happened", async () => {
    const patientId = await aPatientWhoConsented();
    const saved = await aSubmittedReport(patientId);
    const replaced = await begin(patientId, COMPLETE);
    const unfinished = await begin(patientId, "I have a ZQWORD cough");
    // Taking the permission back must not trap the words.
    await withdrawConsent(patientId);
    for (const id of [saved, replaced.submissionId, unfinished.submissionId]) {
      await removeDraft(patientId, id);
      expect(await rowsOf(id)).toEqual(NOTHING);
    }
    const events = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "intake.removed"));
    expect(events.map((event) => event.subjectId)).toEqual([
      saved,
      replaced.submissionId,
      unfinished.submissionId,
    ]);
    expect(JSON.stringify(events)).not.toContain("ZQWORD");
  });

  it("is refused to anyone else", async () => {
    const draft = await begin(await aPatientWhoConsented(), COMPLETE);
    await expect(
      removeDraft(await aPatientWhoConsented(), draft.submissionId),
    ).rejects.toMatchObject({ code: "not_found" });
    expect((await rowsOf(draft.submissionId)).submissions).toBe(1);
  });

  it("is refused once an appointment held them, even a cancelled one", async () => {
    const patientId = await aPatientWhoConsented();
    const submissionId = await aSubmittedReport(patientId);
    const slot = await aSlot(await anApprovedDoctor());
    const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
    await expect(removeDraft(patientId, submissionId)).rejects.toMatchObject({
      code: "already_sent",
    });
    await cancelAppointment({ id: patientId, role: "patient" }, id);
    await expect(removeDraft(patientId, submissionId)).rejects.toMatchObject({
      code: "already_sent",
    });
    expect((await rowsOf(submissionId)).submissions).toBe(1);
  });

  it("has one clear winner against sending or booking at the same moment", async () => {
    const patientId = await aPatientWhoConsented();
    const doctorId = await anApprovedDoctor();
    const visit = async (hours: number) =>
      (await bookAppointment(patientId, { slotId: (await aSlot(doctorId, hours)).id }))
        .id;

    const sentFirst = await aSubmittedReport(patientId);
    const first = await visit(24);
    const [sent, tooLate] = await overlapping(
      () => attachReport(patientId, first, sentFirst),
      () => removeDraft(patientId, sentFirst),
    );
    expect(sent.status).toBe("fulfilled");
    expect(tooLate).toMatchObject({ reason: { code: "already_sent" } });

    const removedFirst = await aSubmittedReport(patientId);
    const second = await visit(26);
    const [removed, refused] = await overlapping(
      () => removeDraft(patientId, removedFirst),
      () => attachReport(patientId, second, removedFirst),
    );
    expect(removed.status).toBe("fulfilled");
    expect(refused).toMatchObject({ reason: { code: "not_found" } });

    const alsoRemoved = await aSubmittedReport(patientId);
    const slot = await aSlot(doctorId, 28);
    const [gone, noBooking] = await overlapping(
      () => removeDraft(patientId, alsoRemoved),
      () => bookAppointment(patientId, { slotId: slot.id, submissionId: alsoRemoved }),
    );
    expect(gone.status).toBe("fulfilled");
    expect(noBooking).toMatchObject({ reason: { code: "not_found" } });
  });
});
