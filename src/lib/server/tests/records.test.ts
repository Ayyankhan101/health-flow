import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  attachReport,
  bookAppointment,
  cancelAppointment,
  markMissed,
} from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { startIntake } from "../intake";
import { hasHistory, healthRecord, patientHistory } from "../records";
import { saveReport } from "../reports";
import { reviewReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor, hoursFromNow } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const FULL =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

async function anIntake(patientId: string, description: string, send = false) {
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, { description, locale: "en" });
  if (send) await saveReport(patientId, draft.submissionId, {});
  return draft.submissionId;
}

async function aBooking(patientId: string, doctorId: string, hours = 24) {
  const slot = await aSlot(doctorId, hours);
  return { slot, ...(await bookAppointment(patientId, { slotId: slot.id })) };
}

/** One booked visit each with `count` doctors, a day apart. */
async function visitsWithDoctors(patientId: string, count: number) {
  const visits = [];
  for (let i = 0; i < count; i += 1) {
    const doctorId = await anApprovedDoctor();
    visits.push({ doctorId, ...(await aBooking(patientId, doctorId, 24 * (i + 1))) });
  }
  return visits;
}

/**
 * Moves the visits to one moment, in id order: without a second sort key the database
 * would hand them back that way, which is the reverse of what the lists promise. A
 * doctor cannot have two visits at one time, hence a doctor for each.
 */
async function toOneMoment(ids: string[]) {
  const startsAt = hoursFromNow(200);
  for (const id of [...ids].sort()) {
    await db.update(appointment).set({ startsAt }).where(eq(appointment.id, id));
  }
}

const idsDescending = (ids: string[]) => [...ids].sort().reverse();

describe("the patient's health record", () => {
  it("keeps every appointment, whatever became of it, newest first", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const cancelled = await aBooking(patientId, doctorId, 24);
    await cancelAppointment({ id: patientId, role: "patient" }, cancelled.id);
    const live = await aBooking(patientId, doctorId, 48);

    const { appointments } = await healthRecord(patientId);
    expect(appointments.map((entry) => [entry.appointmentId, entry.status])).toEqual([
      [live.id, "confirmed"],
      [cancelled.id, "cancelled"],
    ]);
  });

  it("keeps visits at the same time in one order, by id", async () => {
    const patientId = await aPatient();
    const visits = await visitsWithDoctors(patientId, 4);
    // A patient has one confirmed visit at a time, so the others are cancelled.
    for (const visit of visits.slice(1)) {
      await cancelAppointment({ id: patientId, role: "patient" }, visit.id);
    }
    const ids = visits.map((visit) => visit.id);
    await toOneMoment(ids);

    const { appointments } = await healthRecord(patientId);
    expect(appointments.map((entry) => entry.appointmentId)).toEqual(idsDescending(ids));
  });

  it("names the answers each appointment holds, and none for one without", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const bare = await aBooking(patientId, doctorId, 24);
    const held = await aBooking(patientId, doctorId, 48);
    const submissionId = await anIntake(patientId, FULL, true);
    await attachReport(patientId, held.id, submissionId);

    const { appointments } = await healthRecord(patientId);
    expect(
      appointments.map((entry) => [entry.appointmentId, entry.submissionId]),
    ).toEqual([
      [held.id, submissionId],
      [bare.id, null],
    ]);
  });

  it("keeps every intake: sent, unfinished and replaced ones, with the patient's words", async () => {
    const patientId = await aPatient();
    const replaced = await anIntake(patientId, "I have a headache");
    const sent = await anIntake(patientId, FULL, true);
    const unfinished = await anIntake(patientId, "My back hurts");

    const { intakes } = await healthRecord(patientId);
    expect(intakes.map((entry) => [entry.submissionId, entry.status])).toEqual([
      [unfinished, "in_progress"],
      [sent, "submitted"],
      [replaced, "discarded"],
    ]);
    expect(intakes[0]).toMatchObject({ report: null, words: "My back hurts" });
    expect(intakes[1]!.report?.originalWords[0]).toContain("cough");
    expect(intakes[1]!.submittedAt).toBeInstanceOf(Date);
    expect(intakes[2]).toMatchObject({ report: null, words: "I have a headache" });
  });

  it("says a saved report was sent once any appointment has held it", async () => {
    const patientId = await aPatient();
    const booking = await aBooking(patientId, await anApprovedDoctor());
    const submissionId = await anIntake(patientId, FULL, true);

    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      status: "submitted",
      sent: false,
      live: false,
    });
    await attachReport(patientId, booking.id, submissionId);
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      sent: true,
      live: true,
    });

    // The appointment goes away, but the report was still sent to a doctor.
    await cancelAppointment({ id: patientId, role: "patient" }, booking.id);
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      sent: true,
      live: false,
    });
  });

  it("takes 'checked' from the appointment that holds the report now", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const first = await aBooking(patientId, doctorId, 24);
    const submissionId = await anIntake(patientId, FULL, true);
    await attachReport(patientId, first.id, submissionId);
    await reviewReport(doctorId, first.id, {});
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({ reviewed: true });

    // Cancelled: nobody holds it now, but a doctor did check it, so it is never "not sent".
    await cancelAppointment({ id: patientId, role: "patient" }, first.id);
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      reviewed: true,
      sent: true,
      live: false,
    });

    // Held again by a new appointment: that one has not been checked yet.
    const second = await aBooking(patientId, doctorId, 48);
    await attachReport(patientId, second.id, submissionId);
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      reviewed: false,
      sent: true,
      live: true,
    });
  });

  it("counts a missed appointment as having been sent the report", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const booking = await aBooking(patientId, doctorId, 24);
    await attachReport(patientId, booking.id, await anIntake(patientId, FULL, true));
    await markMissed(doctorId, booking.id, hoursFromNow(26));
    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({
      sent: true,
      live: false,
    });
  });

  it("says a report has not been checked until the doctor has checked it", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const booking = await aBooking(patientId, doctorId);
    await attachReport(patientId, booking.id, await anIntake(patientId, FULL, true));

    expect((await healthRecord(patientId)).intakes[0]).toMatchObject({ reviewed: false });
    await reviewReport(doctorId, booking.id, {});
    const { appointments, intakes } = await healthRecord(patientId);
    expect(intakes[0]).toMatchObject({ reviewed: true });
    expect(appointments[0]).toMatchObject({ reviewed: true, hasReport: true });
  });

  it("holds only this patient's own", async () => {
    const patientId = await aPatient();
    const stranger = await aPatient();
    const doctorId = await anApprovedDoctor();
    await aBooking(stranger, doctorId);
    await anIntake(stranger, FULL, true);

    expect(await healthRecord(patientId)).toMatchObject({
      appointments: [],
      intakes: [],
    });
  });

  it("records that the patient read it", async () => {
    const patientId = await aPatient();
    await healthRecord(patientId);
    const events = (await db.select().from(auditEvent)).filter(
      (event) => event.action === "record.viewed",
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ actorType: "patient", actorId: patientId });
  });
});

describe("what a doctor sees of a patient's past", () => {
  it("keeps completed visits at the same time in one order, by id", async () => {
    const patientId = await aPatient();
    const visits = await visitsWithDoctors(patientId, 3);
    for (const visit of visits) {
      await finishConsultation(
        visit.doctorId,
        visit.id,
        { notes: "Seen." },
        visit.slot.startsAt,
      );
    }
    const ids = visits.map((visit) => visit.id);
    await toOneMoment(ids);
    // A doctor with a visit still to come reads the visits with the others too.
    const reader = await anApprovedDoctor();
    await aBooking(patientId, reader, 120);
    await grantConsent(patientId, { locale: "en" });

    const { records, shared } = await patientHistory(reader, patientId);
    expect(shared).toBe(true);
    expect(records.map((entry) => entry.appointmentId)).toEqual(idsDescending(ids));
  });

  it("does not say which answers a visit held", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const booking = await aBooking(patientId, doctorId, 48);
    await attachReport(patientId, booking.id, await anIntake(patientId, FULL, true));
    await reviewReport(doctorId, booking.id, {});
    await finishConsultation(
      doctorId,
      booking.id,
      { notes: "Seen." },
      booking.slot.startsAt,
    );

    const { records } = await patientHistory(doctorId, patientId);
    expect(records).toHaveLength(1);
    expect(records[0]!.report).not.toBeNull();
    expect(Object.keys(records[0]!)).not.toContain("submissionId");
  });

  it("never includes drafts, cancelled appointments or reports nobody has checked", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const cancelled = await aBooking(patientId, await anApprovedDoctor(), 24);
    await cancelAppointment({ id: patientId, role: "patient" }, cancelled.id);
    const booking = await aBooking(patientId, doctorId, 48);
    await anIntake(patientId, "My back hurts");
    await attachReport(patientId, booking.id, await anIntake(patientId, FULL, true));
    await anIntake(patientId, "I feel dizzy");

    expect((await patientHistory(doctorId, patientId)).records).toEqual([]);

    await reviewReport(doctorId, booking.id, {});
    await finishConsultation(
      doctorId,
      booking.id,
      { notes: "Seen." },
      new Date(booking.slot.startsAt.getTime() + 20 * 60_000),
    );
    const { records } = await patientHistory(doctorId, patientId);
    expect(records.map((entry) => entry.appointmentId)).toEqual([booking.id]);
    expect(records[0]!.report?.originalWords[0]).toContain("cough");
  });
});

describe("whether a patient has history to show a doctor", () => {
  const complete = async (patientId: string, doctorId: string, hours: number) => {
    const booking = await aBooking(patientId, doctorId, hours);
    await finishConsultation(
      doctorId,
      booking.id,
      { notes: "Seen." },
      new Date(booking.slot.startsAt.getTime() + 60_000),
    );
    return booking;
  };

  it("is empty while the doctor holds only a visit that has not happened", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    await aBooking(patientId, doctorId, 24);
    expect(await hasHistory(doctorId, patientId)).toBe(false);
  });

  it("is there once a visit with this doctor is completed", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    await complete(patientId, doctorId, 0.1);
    expect(await hasHistory(doctorId, patientId)).toBe(true);
  });

  it("shows another doctor's completed visit only while the patient's consent stands", async () => {
    const patientId = await aPatient();
    const first = await anApprovedDoctor();
    const second = await anApprovedDoctor();
    await complete(patientId, first, 0.1);
    await aBooking(patientId, second, 48);
    expect(await hasHistory(second, patientId)).toBe(false);
    await grantConsent(patientId, { locale: "en" });
    expect(await hasHistory(second, patientId)).toBe(true);
    await withdrawConsent(patientId);
    expect(await hasHistory(second, patientId)).toBe(false);
    expect(await hasHistory(first, patientId)).toBe(true);
  });

  it("leaves out a visit that is waiting for payment", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const booking = await complete(patientId, doctorId, 0.1);
    await db
      .update(appointment)
      .set({ paymentDue: true, paidAt: null })
      .where(eq(appointment.id, booking.id));
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    try {
      expect(await hasHistory(doctorId, patientId)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
