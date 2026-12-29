import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment, savedReportPreview } from "../appointments";
import { grantConsent } from "../consent";
import { answerFollowUp, currentDraft, startIntake, type Draft } from "../intake";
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
  it("asks what is missing, then the five for the booked doctor", async () => {
    const patientId = await aConsentingPatient();
    const visit = await aVisitWith("Gynecologist", patientId);
    const started = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      appointmentId: visit.id,
    });
    const { asked, draft } = await answerAll(patientId, started);
    expect(asked).toEqual([
      "severity",
      "allergies",
      "prior_consultation",
      ...GYNECOLOGIST,
    ]);

    const report = await patientReport(patientId, draft.submissionId);
    for (const slot of ["prior_consultation", ...GYNECOLOGIST]) {
      expect(report.content.items.find((item) => item.slot === slot)).toMatchObject({
        status: "provided",
        value: `about ${slot}`,
      });
    }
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
    const started = await startIntake(patientId, {
      description: `${DESCRIPTION} I already saw a doctor last week.`,
      locale: "en",
      specialty: "Dentist",
    });
    const { asked } = await answerAll(patientId, started);
    expect(asked).not.toContain("prior_consultation");
  });

  it("counts the questions, so the patient knows how many are left", async () => {
    const patientId = await aConsentingPatient();
    let draft = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
      specialty: "Dentist",
    });
    expect(draft.progress).toEqual({ number: 1, total: 8 });
    draft = await answerFollowUp(patientId, draft.submissionId, { text: "6" });
    expect(draft.progress).toEqual({ number: 2, total: 8 });
    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    expect(draft.progress).toEqual({ number: 3, total: 8 });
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
