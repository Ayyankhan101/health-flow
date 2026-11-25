import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, auditEvent, clinic, doctor, patient, patientAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { bookAppointment, listUpcomingAppointments } from "../booking";
import type { CurrentPatient } from "../patient-auth";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

async function seedDoctor(values: {
  clinicId: string;
  email: string;
  displayName: string;
  active?: boolean;
}): Promise<string> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(doctor)
    .values({
      clinicId: values.clinicId,
      email: values.email,
      passwordHash,
      displayName: values.displayName,
      active: values.active ?? true,
    })
    .returning();
  return row.id;
}

async function seedAccount(email: string, displayName: string): Promise<CurrentPatient> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName, passwordHash, emailVerifiedAt: new Date() })
    .returning();
  return { id: row.id, email: row.email, displayName: row.displayName };
}

function futureTime(): string {
  return new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
}

/**
 * Phase 3: the signed-in patient books an appointment with a doctor from the
 * directory. A patient account is not clinic-scoped (ADR-0008), so booking
 * claims — or, on first booking, creates — the clinic-scoped `patient` row
 * that the appointment hangs off, and the clinic itself is derived from the
 * chosen doctor. No session or invitation exists yet: the AI draft (Phase 4)
 * creates those.
 */
describe("bookAppointment", () => {
  it("claims the patient row already linked to the account instead of creating a second one", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const doctorId = await seedDoctor({
      clinicId,
      email: "dr@booking.test",
      displayName: "Dr. Booking",
    });
    const account = await seedAccount("ahmed@booking.test", "Ahmed Raza");
    const [existing] = await db
      .insert(patient)
      .values({ clinicId, accountId: account.id, firstName: "Ahmed" })
      .returning();

    const scheduledFor = futureTime();
    const created = await bookAppointment(account, { doctorId, scheduledFor });
    expect(created).toMatchObject({ ok: true });

    const rows = await db
      .select()
      .from(patient)
      .where(eq(patient.accountId, account.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(existing.id);

    const [booked] = await db.select().from(appointment);
    expect(booked).toMatchObject({
      clinicId,
      doctorId,
      patientId: existing.id,
      status: "scheduled",
    });
    expect(booked.scheduledFor.toISOString()).toBe(new Date(scheduledFor).toISOString());
  });

  it("creates a patient row at the chosen doctor's clinic when the account has none", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const doctorId = await seedDoctor({
      clinicId,
      email: "dr@booking.test",
      displayName: "Dr. Booking",
    });
    const account = await seedAccount("sana@booking.test", "Sana Iqbal");

    const created = await bookAppointment(account, { doctorId, scheduledFor: futureTime() });
    expect(created).toMatchObject({ ok: true });

    const rows = await db.select().from(patient).where(eq(patient.accountId, account.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ clinicId, firstName: "Sana" });

    const [booked] = await db.select().from(appointment);
    expect(booked.patientId).toBe(rows[0].id);
  });

  it("keeps one patient row per clinic for an account that books at two clinics", async () => {
    const firstClinicId = await seedClinic("First Clinic");
    const secondClinicId = await seedClinic("Second Clinic");
    const firstDoctorId = await seedDoctor({
      clinicId: firstClinicId,
      email: "one@booking.test",
      displayName: "Dr. One",
    });
    const secondDoctorId = await seedDoctor({
      clinicId: secondClinicId,
      email: "two@booking.test",
      displayName: "Dr. Two",
    });
    const account = await seedAccount("multi@booking.test", "Multi Clinic");

    await bookAppointment(account, { doctorId: firstDoctorId, scheduledFor: futureTime() });
    await bookAppointment(account, { doctorId: secondDoctorId, scheduledFor: futureTime() });

    const rows = await db.select().from(patient).where(eq(patient.accountId, account.id));
    expect(rows.map((row) => row.clinicId).sort()).toEqual(
      [firstClinicId, secondClinicId].sort(),
    );

    const appointments = await db.select().from(appointment);
    expect(appointments).toHaveLength(2);
    expect(appointments.map((row) => row.clinicId).sort()).toEqual(
      [firstClinicId, secondClinicId].sort(),
    );
  });

  it("records the booking on the audit chain as the patient", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const doctorId = await seedDoctor({
      clinicId,
      email: "dr@booking.test",
      displayName: "Dr. Booking",
    });
    const account = await seedAccount("audit@booking.test", "Audit Patient");

    const created = await bookAppointment(account, { doctorId, scheduledFor: futureTime() });
    if (!created.ok) throw new Error(created.error);

    const events = await db.select().from(auditEvent);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      clinicId,
      actorType: "patient",
      actorId: account.id,
      action: "appointment.booked",
      subjectType: "appointment",
      subjectId: created.appointmentId,
    });
  });

  it("rejects an unknown or inactive doctor with a stable code and writes nothing", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const inactiveDoctorId = await seedDoctor({
      clinicId,
      email: "closed@booking.test",
      displayName: "Dr. Closed",
      active: false,
    });
    const account = await seedAccount("reject@booking.test", "Reject Patient");

    const unknown = await bookAppointment(account, {
      doctorId: "00000000-0000-4000-8000-000000000000",
      scheduledFor: futureTime(),
    });
    expect(unknown).toEqual({ ok: false, error: "doctor_unavailable" });

    const inactive = await bookAppointment(account, {
      doctorId: inactiveDoctorId,
      scheduledFor: futureTime(),
    });
    expect(inactive).toEqual({ ok: false, error: "doctor_unavailable" });

    expect(await db.select().from(patient)).toHaveLength(0);
    expect(await db.select().from(appointment)).toHaveLength(0);
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });

  it("rejects an unparseable or past time with a stable code and writes nothing", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const doctorId = await seedDoctor({
      clinicId,
      email: "dr@booking.test",
      displayName: "Dr. Booking",
    });
    const account = await seedAccount("time@booking.test", "Time Patient");

    const unparseable = await bookAppointment(account, {
      doctorId,
      scheduledFor: "not-a-date",
    });
    expect(unparseable).toEqual({ ok: false, error: "invalid_time" });

    const past = await bookAppointment(account, {
      doctorId,
      scheduledFor: new Date(Date.now() - 60_000).toISOString(),
    });
    expect(past).toEqual({ ok: false, error: "invalid_time" });

    expect(await db.select().from(patient)).toHaveLength(0);
    expect(await db.select().from(appointment)).toHaveLength(0);
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });
});

describe("listUpcomingAppointments", () => {
  it("returns only this account's upcoming appointments with the doctor's name", async () => {
    const clinicId = await seedClinic("Booking Clinic");
    const doctorId = await seedDoctor({
      clinicId,
      email: "dr@booking.test",
      displayName: "Dr. Booking",
    });
    const account = await seedAccount("list@booking.test", "List Patient");
    const other = await seedAccount("other@booking.test", "Other Patient");

    const booked = await bookAppointment(account, {
      doctorId,
      scheduledFor: futureTime(),
    });
    if (!booked.ok) throw new Error(booked.error);

    // An old appointment of the same patient (older than the few-hour window an
    // appointment stays visible after its time): not listed.
    const [claimed] = await db
      .select()
      .from(patient)
      .where(eq(patient.accountId, account.id));
    await db.insert(appointment).values({
      clinicId,
      doctorId,
      patientId: claimed.id,
      scheduledFor: new Date(Date.now() - 12 * 60 * 60 * 1000),
      status: "completed",
    });

    // Another account's future appointment: never another patient's business.
    const otherBooked = await bookAppointment(other, {
      doctorId,
      scheduledFor: futureTime(),
    });
    if (!otherBooked.ok) throw new Error(otherBooked.error);

    const rows = await listUpcomingAppointments(account);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      appointmentId: booked.appointmentId,
      doctorName: "Dr. Booking",
      status: "scheduled",
    });
    expect(new Date(rows[0].scheduledFor).getTime()).toBeGreaterThan(Date.now());
  });

  it("returns an empty list for an account that has booked nothing", async () => {
    const account = await seedAccount("none@booking.test", "Nobody");
    expect(await listUpcomingAppointments(account)).toEqual([]);
  });
});
