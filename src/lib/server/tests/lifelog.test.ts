import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { startIntake } from "../intake";
import { healthRecord, patientHistory, type LogEntry } from "../records";
import { saveReport } from "../reports";
import { reviewReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor, payFor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const COUGH =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies.";
const KNEE =
  "My knee has hurt for 1 week, it is 5/10. I am taking nothing new. No allergies.";

/** A visit that went all the way: booked, described, paid, reviewed, finished. */
async function aFinishedVisit(
  patientId: string,
  doctorId: string,
  options: { hours: number; words: string; assessment: string; medicine: string },
) {
  const slot = await aSlot(doctorId, options.hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  const draft = await startIntake(patientId, {
    description: options.words,
    locale: "en",
    appointmentId: id,
  });
  await saveReport(patientId, draft.submissionId, {});
  await payFor(patientId, id);
  await reviewReport(doctorId, id, {});
  await finishConsultation(
    doctorId,
    id,
    {
      notes: "Seen and examined.",
      assessment: options.assessment,
      prescription: [
        {
          medicine: options.medicine,
          dose: "5 ml",
          frequency: "twice a day",
          duration: "3 days",
        },
      ],
    },
    slot.startsAt,
  );
  return id;
}

const kinds = (entries: LogEntry[]) => entries.map((entry) => entry.kind);

async function aPatientWithTwoDoctors() {
  const patientId = await aPatient("Amina Khan");
  await grantConsent(patientId, { locale: "en" });
  const first = await anApprovedDoctor({
    fullName: "Dr First",
    specialty: "General Physician",
  });
  const second = await anApprovedDoctor({
    fullName: "Dr Second",
    specialty: "Orthopedic Surgeon",
  });
  return { patientId, first, second };
}

describe("the patient's lifelong log", () => {
  it("starts at account creation and records every intake and every visit", async () => {
    const { patientId, first } = await aPatientWithTwoDoctors();
    const alone = await startIntake(patientId, { description: KNEE, locale: "en" });
    await saveReport(patientId, alone.submissionId, {});
    await aFinishedVisit(patientId, first, {
      hours: 24,
      words: COUGH,
      assessment: "Seasonal cough",
      medicine: "Test syrup",
    });

    const log = await healthRecord(patientId);
    expect(kinds(log).sort()).toEqual(["account", "symptoms", "visit"]);
    expect(kinds(log).at(-1)).toBe("account");
    const visit = log.find((entry) => entry.kind === "visit");
    expect(visit).toMatchObject({
      doctorName: "Dr First",
      specialty: "General Physician",
      status: "completed",
      note: { assessment: "Seasonal cough" },
      prescription: { items: [{ medicine: "Test syrup" }] },
    });
    const symptoms = log.find((entry) => entry.kind === "symptoms");
    expect(symptoms).toMatchObject({ appointmentId: null });
  });

  it("keeps a booked visit that never happened", async () => {
    const { patientId, first } = await aPatientWithTwoDoctors();
    const slot = await aSlot(first, 30);
    await bookAppointment(patientId, { slotId: slot.id });
    const visit = (await healthRecord(patientId)).find((entry) => entry.kind === "visit");
    expect(visit).toMatchObject({ status: "confirmed", paid: false, report: null });
  });
});

describe("what a second doctor sees", () => {
  it("shows the earlier doctor, what was prescribed and the assessment", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, {
      hours: 24,
      words: COUGH,
      assessment: "Seasonal cough",
      medicine: "Test syrup",
    });

    const slot = await aSlot(second, 48);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const draft = await startIntake(patientId, {
      description: KNEE,
      locale: "en",
      appointmentId: id,
    });
    await saveReport(patientId, draft.submissionId, {});
    await payFor(patientId, id);

    const { log } = await patientHistory(second, patientId);
    const earlier = log.find(
      (entry) => entry.kind === "visit" && entry.doctorName === "Dr First",
    );
    expect(earlier).toMatchObject({
      specialty: "General Physician",
      note: { assessment: "Seasonal cough" },
      prescription: { items: [{ medicine: "Test syrup" }] },
    });
    expect(earlier && "report" in earlier && earlier.report?.originalWords[0]).toContain(
      "cough",
    );
  });

  it("shows nothing to a doctor whose visit is not paid yet", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, {
      hours: 24,
      words: COUGH,
      assessment: "Seasonal cough",
      medicine: "Test syrup",
    });
    const slot = await aSlot(second, 48);
    await bookAppointment(patientId, { slotId: slot.id });
    await expect(patientHistory(second, patientId)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("does not show another doctor's visit that was never paid for", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    const unpaid = await aSlot(first, 24);
    const { id: unpaidId } = await bookAppointment(patientId, { slotId: unpaid.id });
    const earlier = await startIntake(patientId, {
      description: COUGH,
      locale: "en",
      appointmentId: unpaidId,
    });
    await saveReport(patientId, earlier.submissionId, {});

    const slot = await aSlot(second, 48);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const draft = await startIntake(patientId, {
      description: KNEE,
      locale: "en",
      appointmentId: id,
    });
    await saveReport(patientId, draft.submissionId, {});
    await payFor(patientId, id);

    const { log } = await patientHistory(second, patientId);
    const names = log.flatMap((entry) =>
      entry.kind === "visit" ? [entry.doctorName] : [],
    );
    expect(names).toEqual(["Dr Second"]);
  });

  it("limits the doctor to their own visits once consent is withdrawn", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, {
      hours: 24,
      words: COUGH,
      assessment: "Seasonal cough",
      medicine: "Test syrup",
    });
    await aFinishedVisit(patientId, second, {
      hours: 48,
      words: KNEE,
      assessment: "Strained knee",
      medicine: "Other syrup",
    });
    await withdrawConsent(patientId);

    const { log } = await patientHistory(second, patientId);
    const names = log.flatMap((entry) =>
      entry.kind === "visit" ? [entry.doctorName] : [],
    );
    expect(names).toEqual(["Dr Second"]);
  });

  it("records every read of the log by a doctor", async () => {
    const { patientId, first } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, {
      hours: 24,
      words: COUGH,
      assessment: "Seasonal cough",
      medicine: "Test syrup",
    });
    await patientHistory(first, patientId);
    const reads = await db
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.actorId, first), eq(auditEvent.action, "record.viewed")));
    expect(reads).toHaveLength(1);
  });
});
