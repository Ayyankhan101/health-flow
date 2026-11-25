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
import { setMeetingOpen, setMeetingUrl } from "../meeting";
import { getAppointmentDetail } from "../reports";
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
  async function paidReadyAppointment(account: CurrentPatient, clinicId: string, withLink = true) {
    const id = await seedAppointment(account, clinicId);
    await markDraftReady(id);
    if (withLink) {
      await db.update(appointment).set({ meetingUrl: ROOM }).where(eq(appointment.id, id));
    }
    await payFor(account, id);
    return id;
  }

  const stateOf = async (account: CurrentPatient, id: string) =>
    (await listUpcomingAppointments(account)).find((row) => row.appointmentId === id)!;

  it("a paid appointment waits for the doctor's go-ahead and never leaks the link before it", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const account = await seedAccount("meet@test.dev");
    const id = await paidReadyAppointment(account, clinicId);

    const row = await stateOf(account, id);
    expect(row.meeting).toBe("waiting");
    expect(row.meetingUrl).toBeNull();
  });

  it("becomes joinable only once the doctor has opened the meeting", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await paidReadyAppointment(account, clinicId);

    // Another clinic's doctor cannot open it; the owning clinic's doctor can.
    expect(await setMeetingOpen(treating, { appointmentId: id, open: true })).toEqual({ ok: true });
    const open = await stateOf(account, id);
    expect(open.meeting).toBe("open");
    expect(open.meetingUrl).toBe(ROOM);

    expect(await setMeetingOpen(treating, { appointmentId: id, open: false })).toEqual({ ok: true });
    const closed = await stateOf(account, id);
    expect(closed.meeting).toBe("waiting");
    expect(closed.meetingUrl).toBeNull();
  });

  it("an unpaid appointment has no meeting at all, even if the doctor opened it", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await markDraftReady(id);
    await db.update(appointment).set({ meetingUrl: ROOM }).where(eq(appointment.id, id));
    await setMeetingOpen(treating, { appointmentId: id, open: true });

    const row = await stateOf(account, id);
    expect(row.meeting).toBe("none");
    expect(row.meetingUrl).toBeNull();
  });

  it("stays on the dashboard around the scheduled time, so Join does not vanish when it matters", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const account = await seedAccount("meet@test.dev");
    const recent = await seedAppointment(account, clinicId);
    const stale = await seedAppointment(account, clinicId);
    await db.update(appointment).set({ scheduledFor: new Date(Date.now() - 2 * 60 * 60 * 1000) }).where(eq(appointment.id, recent));
    await db.update(appointment).set({ scheduledFor: new Date(Date.now() - 9 * 60 * 60 * 1000) }).where(eq(appointment.id, stale));

    const ids = (await listUpcomingAppointments(account)).map((row) => row.appointmentId);
    expect(ids).toContain(recent);
    expect(ids).not.toContain(stale);
  });

  it("keeps an opened meeting visible even long after the scheduled time", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await paidReadyAppointment(account, clinicId);
    await setMeetingOpen(treating, { appointmentId: id, open: true });
    await db.update(appointment).set({ scheduledFor: new Date(Date.now() - 9 * 60 * 60 * 1000) }).where(eq(appointment.id, id));

    expect((await listUpcomingAppointments(account)).map((row) => row.appointmentId)).toContain(id);
  });
});

describe("setMeetingOpen", () => {
  it("needs a saved link first", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);

    expect(await setMeetingOpen(treating, { appointmentId: id, open: true })).toEqual({
      ok: false,
      error: "no_link",
    });
    const [row] = await db.select().from(appointment);
    expect(row.meetingOpenedAt).toBeNull();
  });

  it("refuses another clinic's appointment, writing nothing", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const otherClinic = await seedClinic("Other Clinic");
    const intruder = await seedDoctor(otherClinic);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await db.update(appointment).set({ meetingUrl: ROOM }).where(eq(appointment.id, id));

    expect(await setMeetingOpen(intruder, { appointmentId: id, open: true })).toEqual({
      ok: false,
      error: "appointment_not_found",
    });
    const [row] = await db.select().from(appointment);
    expect(row.meetingOpenedAt).toBeNull();
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });

  it("audits opening and closing", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await db.update(appointment).set({ meetingUrl: ROOM }).where(eq(appointment.id, id));

    await setMeetingOpen(treating, { appointmentId: id, open: true });
    await setMeetingOpen(treating, { appointmentId: id, open: false });

    const actions = (await db.select().from(auditEvent)).map((event) => event.action);
    expect(actions).toEqual(["appointment.meeting_opened", "appointment.meeting_closed"]);
  });

  it("changing the link closes the meeting, so the patient is never sent to a stale room", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await setMeetingUrl(treating, { appointmentId: id, url: ROOM });
    await setMeetingOpen(treating, { appointmentId: id, open: true });

    await setMeetingUrl(treating, { appointmentId: id, url: "https://meet.google.com/new-room-xyz" });

    const [row] = await db.select().from(appointment);
    expect(row.meetingOpenedAt).toBeNull();
    // The implicit close is audited like an explicit one.
    const actions = (await db.select().from(auditEvent)).map((event) => event.action);
    expect(actions).toEqual([
      "appointment.meeting_set",
      "appointment.meeting_opened",
      "appointment.meeting_set",
      "appointment.meeting_closed",
    ]);
  });

  it("saving the same link again leaves an open meeting open", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await setMeetingUrl(treating, { appointmentId: id, url: ROOM });
    await setMeetingOpen(treating, { appointmentId: id, open: true });

    await setMeetingUrl(treating, { appointmentId: id, url: ROOM });

    const [row] = await db.select().from(appointment);
    expect(row.meetingOpenedAt).not.toBeNull();
  });
});

describe("getAppointmentDetail before the interview starts", () => {
  it("still opens for the doctor, with payment and meeting state", async () => {
    const clinicId = await seedClinic("Meeting Clinic");
    const treating = await seedDoctor(clinicId);
    const account = await seedAccount("meet@test.dev");
    const id = await seedAppointment(account, clinicId);
    await setMeetingUrl(treating, { appointmentId: id, url: ROOM });

    const detail = await getAppointmentDetail(treating, id);
    expect(detail).toMatchObject({
      appointmentId: id,
      sessionId: null,
      status: "no_interview",
      meetingUrl: ROOM,
      meetingOpen: false,
      paymentStatus: null,
    });
  });
});
