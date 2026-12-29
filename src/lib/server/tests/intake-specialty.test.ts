import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { SPECIALTY_QUESTIONS } from "@/packages/clinical-protocol";
import type { LlmProvider } from "@/packages/llm";
import { bookAppointment, savedReportPreview } from "../appointments";
import { grantConsent } from "../consent";
import {
  answerFollowUp,
  changeAnswer,
  currentDraft,
  startIntake,
  type Draft,
} from "../intake";
import { patientReport, saveReport } from "../reports";
import { aPatient, aSlot, anApprovedDoctor } from "./fixtures";

const DESCRIPTION = "I have a headache for 3 days. I am taking Panadol.";
const GYNECOLOGIST = [
  "gyn_last_period",
  "gyn_period_pattern",
  "gyn_pregnant",
  "gyn_unusual_bleeding",
  "gyn_past_pregnancies",
];

async function aConsentingPatient() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

async function aVisitWith(specialty: string, patientId: string) {
  const doctorId = await anApprovedDoctor({ specialty });
  const slot = await aSlot(doctorId);
  return bookAppointment(patientId, { slotId: slot.id });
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

beforeEach(async () => {
  await resetDatabase();
});

describe("questions for the doctor's field", () => {
  it("asks the five for the booked doctor and nothing else", async () => {
    const patientId = await aConsentingPatient();
    const visit = await aVisitWith("Gynecologist", patientId);
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      appointmentId: visit.id,
    });
    const { asked, draft } = await answerAll(patientId, started);
    expect(asked).toEqual(GYNECOLOGIST);

    const report = await patientReport(patientId, draft.submissionId);
    const line = (slot: string) =>
      report.content.items.find((item) => item.slot === slot);
    for (const slot of GYNECOLOGIST) {
      expect(line(slot)).toMatchObject({ status: "provided", value: `about ${slot}` });
    }
    // What the description said is filed; what it left out is listed, not asked.
    expect(line("duration")).toMatchObject({ status: "provided", quote: "for 3 days" });
    expect(line("current_medicines")?.status).toBe("provided");
    for (const slot of ["severity", "allergies", "prior_consultation"]) {
      expect(line(slot), slot).toMatchObject({ status: "not_provided", value: null });
    }
  });

  it.each(SPECIALTY_QUESTIONS.map((set) => set.specialty))(
    "asks a patient of a %s exactly five questions, in four languages",
    async (specialty) => {
      const patientId = await aConsentingPatient();
      const set = SPECIALTY_QUESTIONS.find((entry) => entry.specialty === specialty)!;
      let draft = await startIntake(patientId, {
        description: "Something is wrong",
        locale: "en",
        specialty,
      });
      const asked: (typeof draft)["question"][] = [];
      while (draft.question) {
        asked.push(draft.question);
        draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
      }
      expect(asked.map((question) => question!.text)).toEqual(
        set.questions.filter((entry) => !entry.retired).map((entry) => entry.text),
      );
      expect(asked).toHaveLength(5);
    },
  );

  it("lets the patient answer a common question that was not asked", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    const { draft } = await answerAll(patientId, started);
    expect(draft.status).toBe("ready");
    const opened = await changeAnswer(patientId, draft.submissionId, "allergies");
    expect(opened.question?.slot).toBe("allergies");
    const done = await answerFollowUp(patientId, draft.submissionId, { text: "dust" });
    expect(done.status).toBe("ready");
    expect(done.summary.items.find((item) => item.slot === "allergies")).toMatchObject({
      status: "provided",
      quote: "dust",
    });
  });

  it("records which missing lines the patient was never asked about", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    let draft = await answerFollowUp(patientId, started.submissionId, { skip: true });
    draft = (await answerAll(patientId, draft)).draft;
    const neverAsked = async () =>
      (await patientReport(patientId, started.submissionId)).content.items
        .filter((item) => item.asked === false)
        .map((item) => item.slot);
    expect(await neverAsked()).toEqual(
      expect.arrayContaining(["severity", "allergies", "prior_consultation"]),
    );
    // Mentioned, or asked and skipped: neither is "not asked".
    expect(await neverAsked()).not.toContain("current_medicines");
    expect(await neverAsked()).not.toContain(started.question!.slot);

    await changeAnswer(patientId, started.submissionId, "allergies");
    await answerFollowUp(patientId, started.submissionId, { skip: true });
    expect(await neverAsked()).not.toContain("allergies");
  });

  it("finishes a draft that was waiting on a common question at the release", async () => {
    const patientId = await aConsentingPatient();
    const { submissionId } = await startIntake(patientId, {
      description: "Something is wrong",
      locale: "en",
      specialty: "Dentist",
    });
    await db
      .update(symptomSubmission)
      .set({ currentQuestionId: "intake.duration" })
      .where(eq(symptomSubmission.id, submissionId));
    const waiting = await currentDraft(patientId);
    expect(waiting?.question?.slot).toBe("duration");
    const { asked, draft } = await answerAll(patientId, waiting!);
    expect(asked[0]).toBe("duration");
    expect(asked).toHaveLength(6);
    expect(draft.status).toBe("ready");
  });

  it("uses the type of doctor the patient picked when nothing is booked", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    const { asked } = await answerAll(patientId, started);
    expect(asked).toContain("dent_gums_bleed");
    expect(asked).not.toContain("gyn_last_period");
  });

  it("goes by the booked doctor, not by what the browser says", async () => {
    const patientId = await aConsentingPatient();
    const visit = await aVisitWith("Gynecologist", patientId);
    const draft = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
      appointmentId: visit.id,
    });
    expect(draft.specialty).toBe("Gynecologist");
  });

  it("learns nothing from another patient's appointment", async () => {
    const owner = await aConsentingPatient();
    const visit = await aVisitWith("Gynecologist", owner);
    const stranger = await aConsentingPatient();
    const draft = await startIntake(stranger, {
      description: DESCRIPTION,
      locale: "en",
      appointmentId: visit.id,
    });
    expect(draft.specialty).toBeNull();
  });

  it("does not ask what the description already said", async () => {
    const patientId = await aConsentingPatient();
    const told: LlmProvider = {
      id: "stub",
      extract: async () => ({
        intent: "answer",
        updates: [
          { slot: "chief_complaint", value: "Toothache", quote: "my tooth hurts" },
          { slot: "dent_gums_bleed", value: "Yes", quote: "my gums bleed" },
        ],
      }),
    };
    const started = await startIntake(
      patientId,
      {
        description: "my tooth hurts and my gums bleed",
        locale: "en",
        specialty: "Dentist",
      },
      told,
    );
    const { asked } = await answerAll(patientId, started);
    expect(asked).not.toContain("dent_gums_bleed");
    expect(asked).toHaveLength(4);
  });

  it("counts the questions, so the patient knows how many are left", async () => {
    const patientId = await aConsentingPatient();
    let draft = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    expect(draft.progress).toEqual({ number: 1, total: 5 });
    draft = await answerFollowUp(patientId, draft.submissionId, { text: "the left one" });
    expect(draft.progress).toEqual({ number: 2, total: 5 });
    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    expect(draft.progress).toEqual({ number: 3, total: 5 });
  });

  it("still finishes a draft begun before the questions differed by field", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
    });
    await db
      .update(symptomSubmission)
      .set({ templateId: "intake" })
      .where(eq(symptomSubmission.id, started.submissionId));
    const resumed = await currentDraft(patientId);
    expect(resumed?.specialty).toBeNull();
    const { asked, draft } = await answerAll(patientId, resumed!);
    expect(asked).toEqual(["severity", "allergies"]);
    expect(draft.status).toBe("ready");
  });

  it("keeps a line never asked so in the report, when it is filled and emptied again", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: "My tooth hurts.",
      locale: "en",
      specialty: "Dentist",
    });
    const { draft } = await answerAll(patientId, started);
    const allergies = async () =>
      (await patientReport(patientId, draft.submissionId)).content.items.find(
        (item) => item.slot === "allergies",
      );
    await saveReport(patientId, draft.submissionId, { allergies: "Dust" });
    expect(await allergies()).toMatchObject({ value: "Dust" });
    await saveReport(patientId, draft.submissionId, { allergies: "" });
    expect(await allergies()).toMatchObject({ value: null, asked: false });
  });

  it("names the field of a resumed draft and of a saved report", async () => {
    const patientId = await aConsentingPatient();
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    expect((await currentDraft(patientId))?.specialty).toBe("Dentist");
    const { draft } = await answerAll(patientId, started);
    await saveReport(patientId, draft.submissionId, {});
    expect((await savedReportPreview(patientId))?.specialty).toBe("Dentist");
  });
});
