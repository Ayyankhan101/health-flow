/** The patient opens their whole record on their profile by giving their password again. */
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { bookAppointment, cancelAppointment } from "../appointments";
import { finishConsultation } from "../consultation";
import { updatePatientProfile } from "../profile";
import { healthRecord, wholeRecord } from "../records";
import { reviewReport } from "../review";
import {
  PASSWORD,
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  stopTheClock,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const reads = (patientId: string) =>
  db
    .select({ id: auditEvent.id })
    .from(auditEvent)
    .where(
      and(eq(auditEvent.action, "record.viewed"), eq(auditEvent.actorId, patientId)),
    );

/** One finished visit now, one coming in three days, both with answers. */
async function aPatientWithVisits() {
  const patientId = await aPatient();
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, 1);
  const past = await bookAppointment(patientId, {
    slotId: slot.id,
    submissionId: await aSubmittedReport(patientId),
  });
  await reviewReport(doctorId, past.id, {});
  await finishConsultation(doctorId, past.id, { notes: "Rest." }, slot.startsAt);
  const startsAt = new Date(Date.now() - 60_000);
  await db.update(appointment).set({ startsAt }).where(eq(appointment.id, past.id));
  const coming = await bookAppointment(patientId, {
    slotId: (await aSlot(doctorId, 72)).id,
    submissionId: await aSubmittedReport(patientId),
  });
  return { patientId, doctorId, past, coming };
}

describe("the whole record", () => {
  it("stays closed without the right password, and nothing counts as read", async () => {
    const { patientId } = await aPatientWithVisits();
    for (const password of ["", "not-the-password", `${PASSWORD} `]) {
      await expect(wholeRecord(patientId, password)).rejects.toMatchObject({
        code: "wrong_password",
        status: 403,
      });
    }
    expect(await reads(patientId)).toHaveLength(0);
  });

  it("holds everything from the day of the account until now, and is audited", async () => {
    const { patientId, past } = await aPatientWithVisits();
    await updatePatientProfile(patientId, {
      fullName: "Amina Khan",
      dateOfBirth: "1990-05-01",
      knownConditions: "Asthma",
    });
    const now = new Date();
    const whole = await wholeRecord(patientId, PASSWORD, { now });
    expect(await reads(patientId)).toHaveLength(1);

    const all = await healthRecord(patientId);
    expect(whole.joinedAt).toEqual(all.joinedAt);
    expect(whole.until).toEqual(now);
    expect(whole.patient).toEqual({
      fullName: "Amina Khan",
      dateOfBirth: "1990-05-01",
      knownConditions: "Asthma",
    });
    expect(whole.intakes).toEqual(all.intakes);
    expect(whole.intakes).toHaveLength(2);
    // The visit still to come is not history yet.
    expect(all.appointments).toHaveLength(2);
    expect(whole.appointments).toEqual(
      all.appointments.filter((entry) => entry.appointmentId === past.id),
    );
    expect(whole.appointments[0]!.note?.notes).toBe("Rest.");
  });

  it("takes a visit in once its time has come, whatever became of it", async () => {
    const { patientId, coming } = await aPatientWithVisits();
    await cancelAppointment({ id: patientId, role: "patient" }, coming.id);
    const later = new Date(Date.now() + 73 * 60 * 60 * 1000);
    const status = async (now?: Date) =>
      (await wholeRecord(patientId, PASSWORD, { now })).appointments.map((a) => a.status);
    expect(await status()).toEqual(["completed"]);
    expect(await status(later)).toEqual(["cancelled", "completed"]);
  });

  it("holds the coming visits too when the health records page asks for them", async () => {
    const { patientId, past, coming } = await aPatientWithVisits();
    const { appointments } = await wholeRecord(patientId, PASSWORD, { coming: true });
    expect(appointments.map((entry) => entry.appointmentId)).toEqual([
      coming.id,
      past.id,
    ]);
    await expect(
      wholeRecord(patientId, "a wrong one", { coming: true }),
    ).rejects.toMatchObject({ code: "wrong_password" });
  });

  it("keeps a visit the doctor completed a little before its time", async () => {
    const { patientId, past } = await aPatientWithVisits();
    const startsAt = new Date(Date.now() + 5 * 60_000);
    await db.update(appointment).set({ startsAt }).where(eq(appointment.id, past.id));
    const { appointments } = await wholeRecord(patientId, PASSWORD);
    expect(appointments.map((entry) => entry.appointmentId)).toEqual([past.id]);
  });

  it("holds nothing of another patient, and opens for no doctor", async () => {
    const { doctorId } = await aPatientWithVisits();
    const other = await aPatient("Other Patient");
    expect(await wholeRecord(other, PASSWORD)).toMatchObject({
      appointments: [],
      intakes: [],
      patient: { fullName: "Other Patient" },
    });
    await expect(wholeRecord(doctorId, PASSWORD)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("counts wrong passwords only: the patient can open it again and again", async () => {
    const patientId = await aPatient();
    await expect(wholeRecord(patientId, "a wrong one")).rejects.toMatchObject({
      code: "wrong_password",
    });
    for (let i = 0; i < 12; i += 1) await wholeRecord(patientId, PASSWORD);
    expect(await reads(patientId)).toHaveLength(12);
  });

  it("stops someone guessing the password", async () => {
    stopTheClock();
    const patientId = await aPatient();
    for (let i = 0; i < 10; i += 1) {
      await expect(wholeRecord(patientId, `guess number ${i}`)).rejects.toMatchObject({
        code: "wrong_password",
      });
    }
    await expect(wholeRecord(patientId, PASSWORD)).rejects.toMatchObject({
      code: "rate_limited_later",
    });
  });
});
