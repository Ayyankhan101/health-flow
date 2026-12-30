import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment, cancelAppointment, OVERRUN_MS } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { hasHistory, healthRecord, patientHistory } from "../records";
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

async function aComingVisit(patientId: string, doctorId: string, hours = 72) {
  const slot = await aSlot(doctorId, hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  const end = slot.startsAt.getTime() + slot.durationMinutes * 60_000;
  return { id, startsAt: slot.startsAt, end };
}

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
    await aComingVisit(patientId, second);
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr Second",
      "Dr First",
    ]);

    await withdrawConsent(patientId);
    const { records, shared, consented } = await patientHistory(second, patientId);
    expect({ shared, consented }).toEqual({ shared: false, consented: false });
    expect(doctors(records)).toEqual(["Dr Second"]);
  });

  it("records every read of the log by a doctor, and how much was shared", async () => {
    const { patientId, first } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aComingVisit(patientId, first);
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

describe("how long a doctor sees the visits with other doctors", () => {
  const SECOND_VISIT = {
    hours: 48,
    words: KNEE,
    assessment: "Strained knee",
    medicine: "Other syrup",
  };

  it("from the booking until the doctor completes the visit", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await expect(patientHistory(second, patientId)).rejects.toMatchObject({
      code: "not_found",
    });

    const visit = await aComingVisit(patientId, second);
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr First",
    ]);

    await finishConsultation(second, visit.id, { notes: "Seen." }, visit.startsAt);
    const after = await patientHistory(second, patientId);
    expect(doctors(after.records)).toEqual(["Dr Second"]);
    expect(after).toMatchObject({ shared: false, consented: true });
    expect(JSON.stringify(after.records)).not.toContain("Seasonal cough");
  });

  it("until the call has closed, when nobody completes the visit", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    const visit = await aComingVisit(patientId, second);
    const last = new Date(visit.end + OVERRUN_MS);
    const later = new Date(last.getTime() + 1);

    expect((await patientHistory(second, patientId, last)).records).toHaveLength(1);
    expect(await hasHistory(second, patientId, last)).toBe(true);

    const after = await patientHistory(second, patientId, later);
    expect(after).toMatchObject({ records: [], shared: false, consented: true });
    expect(await hasHistory(second, patientId, later)).toBe(false);
  });

  it("not through a visit that was cancelled, whatever came before it", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aFinishedVisit(patientId, second, SECOND_VISIT);
    const visit = await aComingVisit(patientId, second);
    expect((await patientHistory(second, patientId)).records).toHaveLength(2);
    await cancelAppointment({ id: patientId, role: "patient" }, visit.id);
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr Second",
    ]);
  });

  it("not through a visit that is waiting for payment, whatever came before it", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aFinishedVisit(patientId, second, SECOND_VISIT);
    const visit = await aComingVisit(patientId, second);
    expect(doctors((await patientHistory(second, patientId)).records)).toEqual([
      "Dr Second",
    ]);
    await payFor(patientId, visit.id);
    expect((await patientHistory(second, patientId)).records).toHaveLength(2);
  });

  it("again when the patient books that doctor again", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aFinishedVisit(patientId, second, SECOND_VISIT);
    expect((await patientHistory(second, patientId)).shared).toBe(false);
    await aComingVisit(patientId, second);
    expect((await patientHistory(second, patientId)).shared).toBe(true);
  });

  it("while the patient sees every visit at any time, with or without permission", async () => {
    const { patientId, first, second } = await aPatientWithTwoDoctors();
    await aFinishedVisit(patientId, first, FIRST_VISIT);
    await aFinishedVisit(patientId, second, SECOND_VISIT);
    await withdrawConsent(patientId);
    await db
      .update(appointment)
      .set({ startsAt: new Date("2020-01-01T10:00:00Z") })
      .where(eq(appointment.doctorId, first));

    const log = await healthRecord(patientId);
    expect(log.appointments).toMatchObject([
      {
        doctorName: "Dr Second",
        note: { assessment: "Strained knee" },
        prescription: { items: [{ medicine: "Other syrup" }] },
      },
      {
        doctorName: "Dr First",
        note: { assessment: "Seasonal cough" },
        prescription: { items: [{ medicine: "Test syrup" }] },
      },
    ]);
  });
});
