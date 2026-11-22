import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  clinic,
  doctor,
  interviewSession,
  patient,
  patientAccount,
  report,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { listUpcomingAppointments } from "../booking";
import { confirmPayment, startPayment } from "../payment";
import { setMeetingUrl } from "../meeting";
import type { CurrentDoctor } from "../auth";
import type { CurrentPatient } from "../patient-auth";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

let doctorSeq = 0;

async function seedDoctor(clinicId: string): Promise<CurrentDoctor> {
  doctorSeq += 1;
  const passwordHash = await hashPassword("integration-test-password");
  const email = `dr-${doctorSeq}@meeting.test`;
  const [row] = await db
    .insert(doctor)
    .values({ clinicId, email, passwordHash, displayName: "Dr. Meeting" })
    .returning();
  return { id: row.id, clinicId: row.clinicId, email: row.email, displayName: row.displayName, role: "doctor" };
}

async function seedAccount(email: string): Promise<CurrentPatient> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName: "Meeting Patient", passwordHash, emailVerifiedAt: new Date() })
    .returning();
  return { id: row.id, email: row.email, displayName: row.displayName };
}

async function seedAppointment(account: CurrentPatient, clinicId: string): Promise<string> {
  const doctorId = (await seedDoctor(clinicId)).id;
  const [patientRow] = await db
    .insert(patient)
    .values({ clinicId, accountId: account.id, firstName: "Meeting" })
    .returning();
  const [row] = await db
    .insert(appointment)
    .values({
      clinicId,
      doctorId,
      patientId: patientRow.id,
      scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000),
    })
    .returning();
  return row.id;
}

/** A finished draft with a report: the state payment opens for. */
async function markDraftReady(appointmentId: string): Promise<void> {
  const [session] = await db
    .insert(interviewSession)
    .values({ appointmentId, templateId: "general", status: "completed" })
    .returning();
  await db.insert(report).values({
    interviewSessionId: session.id,
    status: "ready",
    quality: { verified: 0, unverified: 0, notProvided: 0, total: 0 },
    bankVersion: "test",
  });
}

async function payFor(account: CurrentPatient, appointmentId: string): Promise<void> {
  const opened = await startPayment(account, { appointmentId });
  if (!opened.ok) throw new Error(opened.error);
  const confirmed = await confirmPayment(account, {
    reference: opened.path.replace("/pay/", ""),
  });
  if (!confirmed.ok) throw new Error(confirmed.error);
}

const ROOM = "https://meet.google.com/abc-def-ghi";

/**
 * Phase 6: the meeting. Healthflow never hosts video — the doctor pastes
 * the clinic's external room link onto the appointment, and the flow gate
 * (booking → draft → payment → meeting) means the patient only ever sees it
 * once the appointment is paid.
 */
describe("setMeetingUrl", () => {
  it("stores the external link on the clinic's appointment and audits it", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const set = await setMeetingUrl(treating, { appointmentId, url: ROOM });
    expect(set).toEqual({ ok: true });

    const [row] = await db.select().from(appointment);
    expect(row.meetingUrl).toBe(ROOM);

    const events = await db.select().from(auditEvent);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      clinicId,
      actorType: "doctor",
      actorId: treating.id,
      action: "appointment.meeting_set",
      subjectType: "appointment",
      subjectId: appointmentId,
    });
  });

  it("refuses another clinic's appointment and an unusable URL, writing nothing", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const otherClinicId = await seedClinic("Other Clinic");
    const treating = await seedDoctor(clinicId);
    const stranger = await seedDoctor(otherClinicId);
    const account = await seedAccount("meet@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const refused = await setMeetingUrl(stranger, { appointmentId, url: ROOM });
    expect(refused).toEqual({ ok: false, error: "appointment_not_found" });

    // Only http(s) is a meeting link: a scheme that can execute or embed is
    // rejected before anything is written.
    for (const url of ["javascript:alert(1)", "meet.google.com/abc-def-ghi", ""]) {
      const bad = await setMeetingUrl(treating, { appointmentId, url });
      expect(bad, url).toEqual({ ok: false, error: "invalid_url" });
    }

    const [row] = await db.select().from(appointment);
    expect(row.meetingUrl).toBeNull();
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });
});

describe("listUpcomingAppointments meeting link", () => {
  it("shows the link only on a paid appointment (the flow gate)", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const account = await seedAccount("meet@test.dev");
    const paidId = await seedAppointment(account, clinicId);
    const unpaidId = await seedAppointment(account, clinicId);
    for (const id of [paidId, unpaidId]) {
      await markDraftReady(id);
      await db.update(appointment).set({ meetingUrl: ROOM }).where(eq(appointment.id, id));
    }
    await payFor(account, paidId);

    const rows = await listUpcomingAppointments(account);
    expect(rows).toHaveLength(2);
    const byId = new Map(rows.map((row) => [row.appointmentId, row.meetingUrl]));
    expect(byId.get(paidId)).toBe(ROOM);
    // Payment unlocks the meeting: an unpaid appointment never leaks the link,
    // even though the doctor has already set it.
    expect(byId.get(unpaidId)).toBeNull();
  });
});
