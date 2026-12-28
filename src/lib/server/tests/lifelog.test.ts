import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { healthRecord, patientHistory } from "../records";
import { reviewReport } from "../review";
import {
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  describeFor,
  payFor,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const COUGH =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";
const KNEE =
  "My knee has hurt for 1 week, it is 5/10. I am taking nothing new. No allergies. I have not seen a doctor.";

/** A visit that went all the way: booked, described, reviewed, finished. */
async function aFinishedVisit(
  patientId: string,
  doctorId: string,
  options: { hours: number; words: string; assessment: string; medicine: string },
) {
  const slot = await aSlot(doctorId, options.hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  await describeFor(patientId, id, options.words);
  if (process.env.PAYMENT_PROVIDER) await payFor(patientId, id);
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

const FIRST_VISIT = {
  hours: 24,
  words: COUGH,
  assessment: "Seasonal cough",
  medicine: "Test syrup",
};

const doctors = (records: { doctorName: string }[]) =>
  records.map((entry) => entry.doctorName);

describe("the patient's lifelong log", () => {
  it("starts at account creation and holds every intake and every visit", async () => {
    const before = Date.now();
    const { patientId, first } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    const alone = await aSubmittedReport(patientId, KNEE);

    const log = await healthRecord(patientId);
    expect(log.joinedAt.getTime()).toBeGreaterThanOrEqual(before - 5_000);
    expect(log.joinedAt.getTime()).toBeLessThanOrEqual(
      Math.min(...log.intakes.map((entry) => entry.startedAt.getTime())),
    );
    expect(log.appointments).toMatchObject([
      {
        doctorName: "Dr First",
        specialty: "General Physician",
        status: "completed",
        note: { assessment: "Seasonal cough" },
        prescription: { items: [{ medicine: "Test syrup" }] },
      },
    ]);
    expect(log.intakes.find((entry) => entry.submissionId === alone)).toMatchObject({
      status: "submitted",
      sent: false,
    });
  });
});

describe("what a second doctor sees", () => {
  it("shows the earlier doctor, what was prescribed and the assessment", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    const slot = await aSlot(second, 48);
    await bookAppointment(patientId, { slotId: slot.id });

    const { records, shared } = await patientHistory(second, patientId);
    expect(shared).toBe(true);
    expect(records).toMatchObject([
      {
        doctorName: "Dr First",
        specialty: "General Physician",
        note: { assessment: "Seasonal cough" },
        prescription: { items: [{ medicine: "Test syrup" }] },
      },
    ]);
    expect(records[0]!.report?.originalWords[0]).toContain("cough");
  });

  it("limits the doctor to their own visits once consent is withdrawn", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aFinishedVisit(patientId, second, {
      hours: 48,
      words: KNEE,
      assessment: "Strained knee",
      medicine: "Other syrup",
    });
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr Second",
      "Dr First",
    ]);

    await withdrawConsent(patientId);
    const { records, shared } = await patientHistory(second, patientId);
    expect(shared).toBe(false);
    expect(doctors(records)).toEqual(["Dr Second"]);
  });

  it("records every read of the log by a doctor, and how much was shared", async () => {
    const { patientId, first } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await patientHistory(first, patientId);
    const reads = await db
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.actorId, first), eq(auditEvent.action, "record.viewed")));
    expect(reads).toHaveLength(1);
    expect(reads[0]!.metadata).toMatchObject({ entries: 1, shared: true });
  });

  it("shows nothing to a doctor whose own visit is not paid yet", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    const slot = await aSlot(second, 48);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await expect(patientHistory(second, patientId)).rejects.toMatchObject({
      code: "not_found",
    });

    await describeFor(patientId, id, KNEE);
    await payFor(patientId, id);
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr First",
    ]);
  });
});
