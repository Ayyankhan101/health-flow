import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  clinic,
  doctor,
  interviewSession,
  invitation,
  patient,
  patientAccount,
  report,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { listUpcomingAppointments } from "../booking";
import { openDraft } from "../draft";
import { getInterviewView } from "../interviews";
import type { CurrentPatient } from "../patient-auth";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

let doctorSeq = 0;

async function seedDoctor(clinicId: string): Promise<string> {
  doctorSeq += 1;
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(doctor)
    .values({
      clinicId,
      email: `dr-${doctorSeq}@draft.test`,
      passwordHash,
      displayName: "Dr. Draft",
    })
    .returning();
  return row.id;
}

async function seedAccount(email: string): Promise<CurrentPatient> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName: "Draft Patient", passwordHash, emailVerifiedAt: new Date() })
    .returning();
  return { id: row.id, email: row.email, displayName: row.displayName };
}

async function seedAppointment(account: CurrentPatient, clinicId: string): Promise<string> {
  const doctorId = await seedDoctor(clinicId);
  const [patientRow] = await db
    .insert(patient)
    .values({ clinicId, accountId: account.id, firstName: "Draft" })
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

/**
 * Phase 4: the AI draft of the problem. Booking creates no session — the
 * draft opens the interview (CONTEXT.md: an interview is still reached
 * through an invitation), and the completed interview assembles the report
 * the doctor reads. The signed-in patient can only open drafts for their own
 * appointments.
 */
describe("openDraft", () => {
  it("creates a session and an invitation whose token opens the interview", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const account = await seedAccount("draft@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const opened = await openDraft(account, {
      appointmentId,
      templateId: "mental_health",
      locale: "roman_ur",
    });
    if (!opened.ok) throw new Error(opened.error);

    const [session] = await db.select().from(interviewSession);
    expect(session).toMatchObject({
      appointmentId,
      templateId: "mental_health",
      locale: "roman_ur",
      status: "invited",
    });

    const [invite] = await db.select().from(invitation);
    expect(invite.interviewSessionId).toBe(session.id);
    expect(invite.consumedAt).toBeNull();
    expect(invite.expiresAt.getTime()).toBeGreaterThan(Date.now());

    const events = await db.select().from(auditEvent);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      clinicId,
      actorType: "patient",
      actorId: account.id,
      action: "interview.created",
      subjectType: "interview_session",
      subjectId: session.id,
    });

    // The raw token is returned exactly once and opens the interview view.
    const view = await getInterviewView(opened.token);
    expect(view.ok).toBe(true);
    if (view.ok) {
      expect(view.sessionId).toBe(session.id);
      expect(view.needsConsent).toBe(true);
    }
  });

  it("refuses an appointment that belongs to someone else and writes nothing", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const owner = await seedAccount("owner@test.dev");
    const stranger = await seedAccount("stranger@test.dev");
    const appointmentId = await seedAppointment(owner, clinicId);

    const refused = await openDraft(stranger, {
      appointmentId,
      templateId: "general",
      locale: "en",
    });
    expect(refused).toEqual({ ok: false, error: "appointment_not_found" });

    expect(await db.select().from(interviewSession)).toHaveLength(0);
    expect(await db.select().from(invitation)).toHaveLength(0);
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });

  it("refuses an unknown template before touching the database", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const account = await seedAccount("draft@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const refused = await openDraft(account, {
      appointmentId,
      templateId: "not_a_template",
      locale: "en",
    });
    expect(refused).toEqual({ ok: false, error: "invalid_template" });

    expect(await db.select().from(interviewSession)).toHaveLength(0);
  });

  it("reopening a started draft keeps one session and mints a usable token", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const account = await seedAccount("draft@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const first = await openDraft(account, {
      appointmentId,
      templateId: "general",
      locale: "en",
    });
    if (!first.ok) throw new Error(first.error);
    const second = await openDraft(account, {
      appointmentId,
      templateId: "general",
      locale: "en",
    });
    if (!second.ok) throw new Error(second.error);

    const sessions = await db.select().from(interviewSession);
    expect(sessions).toHaveLength(1);

    // The first token cannot be recovered from its hash, so each open mints a
    // fresh invitation; both must reach the same session until it finishes.
    const otherView = await getInterviewView(second.token);
    expect(otherView.ok).toBe(true);
    if (otherView.ok) expect(otherView.sessionId).toBe(sessions[0].id);
  });

  it("refuses a draft whose interview is already over", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const account = await seedAccount("draft@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);
    await db.insert(interviewSession).values({
      appointmentId,
      templateId: "general",
      status: "completed",
    });

    const refused = await openDraft(account, {
      appointmentId,
      templateId: "general",
      locale: "en",
    });
    expect(refused).toEqual({ ok: false, error: "already_finished" });
    expect(await db.select().from(invitation)).toHaveLength(0);
  });
});

describe("listUpcomingAppointments draft status", () => {
  it("reports pending, started, ready and closed from the session and its report", async () => {
    const clinicId = await seedClinic("Draft Clinic");
    const account = await seedAccount("draft@test.dev");

    const pendingId = await seedAppointment(account, clinicId);
    const startedId = await seedAppointment(account, clinicId);
    const readyId = await seedAppointment(account, clinicId);
    const closedId = await seedAppointment(account, clinicId);

    await db.insert(interviewSession).values({
      appointmentId: startedId,
      templateId: "general",
      status: "in_progress",
    });
    const [readySession] = await db
      .insert(interviewSession)
      .values({ appointmentId: readyId, templateId: "general", status: "completed" })
      .returning();
    await db.insert(report).values({
      interviewSessionId: readySession.id,
      status: "ready",
      quality: { verified: 0, unverified: 0, notProvided: 0, total: 0 },
      bankVersion: "test",
    });
    // A finished interview with no report: openDraft refuses it with
    // already_finished, so a Start button here would dead-end the patient.
    await db.insert(interviewSession).values({
      appointmentId: closedId,
      templateId: "general",
      status: "completed",
    });

    const rows = await listUpcomingAppointments(account);
    // Four appointments, four rows: interviewSession.appointmentId is unique
    // (interview_session_appointment_unique), so the leftJoins cannot
    // duplicate an appointment row.
    expect(rows).toHaveLength(4);
    const byId = new Map(rows.map((row) => [row.appointmentId, row.draftStatus]));
    expect(byId.get(pendingId)).toBe("pending");
    expect(byId.get(startedId)).toBe("started");
    expect(byId.get(readyId)).toBe("ready");
    expect(byId.get(closedId)).toBe("closed");
  });
});
