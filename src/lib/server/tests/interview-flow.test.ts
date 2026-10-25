import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, clinic, consentRecord, doctor, interviewSession, invitation, redFlagEvent, report, reportItem, utterance, auditEvent } from "@/db/schema";
import { closeDatabase, resetDatabase } from "@/db/testing";
import { verifyChain, type AuditEventRecord } from "@/packages/audit";
import { hashPassword } from "@/packages/tenancy";
import { getTemplate } from "@/packages/clinical-protocol";
import type { CurrentDoctor } from "../auth";
import { getInterviewView, grantConsent, submitTurn } from "../interviews";
import { createAppointment, correctReportItem, getReportView, reviewReport } from "../reports";

const ACTOR_TYPES = ["patient", "doctor", "system"] as const;

/** Narrow a persisted audit row to the shape the chain verifier accepts. */
function toAuditRecord(event: typeof auditEvent.$inferSelect): AuditEventRecord {
  const actorType = ACTOR_TYPES.find((candidate) => candidate === event.actorType);
  if (!actorType) throw new Error(`unexpected audit actor type: ${event.actorType}`);
  return {
    id: event.id,
    action: event.action,
    actorType,
    actorId: event.actorId,
    subjectType: event.subjectType,
    subjectId: event.subjectId,
    metadata: event.metadata ?? {},
    createdAt: event.createdAt.toISOString(),
    prevHash: event.prevHash,
    hash: event.hash,
  };
}

let clinicA: { id: string };
let doctorA: CurrentDoctor;
let clinicB: { id: string };
let doctorB: CurrentDoctor;

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();

  [clinicA] = await db.insert(clinic).values({ name: "Clinic A" }).returning();
  [clinicB] = await db.insert(clinic).values({ name: "Clinic B" }).returning();

  const passwordHash = await hashPassword("integration-test-password");
  const [rowA] = await db
    .insert(doctor)
    .values({
      clinicId: clinicA.id,
      email: "a@clinic.test",
      passwordHash,
      displayName: "Dr A",
      role: "admin",
    })
    .returning();
  const [rowB] = await db
    .insert(doctor)
    .values({
      clinicId: clinicB.id,
      email: "b@clinic.test",
      passwordHash,
      displayName: "Dr B",
      role: "doctor",
    })
    .returning();

  doctorA = {
    id: rowA.id,
    clinicId: clinicA.id,
    email: rowA.email,
    displayName: rowA.displayName,
    role: "admin",
  };
  doctorB = {
    id: rowB.id,
    clinicId: clinicB.id,
    email: rowB.email,
    displayName: rowB.displayName,
    role: "doctor",
  };
});

async function newInvitation() {
  const created = await createAppointment(doctorA, {
    patientName: "Test",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  const token = created.inviteUrl.split("/i/")[1];
  return { token, appointmentId: created.appointmentId };
}

describe("consent gate", () => {
  it("refuses a turn before consent and stores no utterance", async () => {
    const { token } = await newInvitation();
    const result = await submitTurn(token, "I have a headache", null);
    expect(result).toEqual({ ok: false, reason: "consent_required" });

    const rows = await db.select().from(utterance);
    expect(rows).toHaveLength(0);
  });

  it("records consent once and starts the interview", async () => {
    const { token } = await newInvitation();
    const view = await grantConsent(token, "ur", null, null);
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.needsConsent).toBe(false);
    expect(view.question?.id).toBe("general.chief_complaint");
    expect(view.locale).toBe("ur");

    const again = await grantConsent(token, "en", null, null);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.locale).toBe("ur");

    const consents = await db.select().from(consentRecord);
    expect(consents).toHaveLength(1);
  });
});

describe("interview completion", () => {
  it("runs the interview to completion and assembles a report", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);

    let completed = false;
    for (let turn = 0; turn < 30 && !completed; turn += 1) {
      const view = await getInterviewView(token);
      if (!view.ok) throw new Error("view failed");
      if (view.completed) {
        completed = true;
        break;
      }

      const question = view.question;
      if (!question) throw new Error("no question");

      const answer =
        question.kind === "scale"
          ? "6"
          : question.choices?.[0]?.label ?? "three days of headache";

      const result = await submitTurn(token, answer, null);
      if (!result.ok) throw new Error(result.reason);
      completed = result.view.completed;
    }

    expect(completed).toBe(true);

    const [session] = await db.select().from(interviewSession).limit(1);
    expect(session.status).toBe("completed");

    const [createdReport] = await db.select().from(report).limit(1);
    expect(createdReport).toBeTruthy();
    expect(createdReport.quality.total).toBeGreaterThan(0);
    expect(createdReport.quality.verified).toBeGreaterThan(0);

    const [invite] = await db.select().from(invitation).limit(1);
    expect(invite.consumedAt).not.toBeNull();

    const detail = await getReportView(doctorA, createdReport.id);
    expect(detail?.items.length).toBeGreaterThan(0);
    expect(detail?.items.some((item) => item.verified)).toBe(true);
    expect(detail?.disclaimer).toMatch(/not a diagnosis/i);
  });

  it("escalates a red flag, stops the interview and still writes a report", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);

    const result = await submitTurn(token, "I have chest pain and cannot breathe", null);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.view.escalation?.severity).toBe("emergency");
    expect(result.view.escalation?.numbers).toContain("1122");
    expect(result.view.completed).toBe(true);

    const [session] = await db.select().from(interviewSession).limit(1);
    expect(session.status).toBe("escalated");
    expect(session.redFlagRuleId).toBe("chest_pain");

    const reports = await db.select().from(report);
    expect(reports).toHaveLength(1);

    // The complaint that raised the alarm must reach the doctor.
    const items = await db.select().from(reportItem).where(eq(reportItem.reportId, reports[0].id));
    const complaint = items.find((item) => item.slotKey === "chief_complaint");
    expect(complaint?.value).toBe("I have chest pain and cannot breathe");
    expect(complaint?.status).toBe("provided");
    expect(complaint?.sourceUtteranceId).not.toBeNull();
  });

  it("keeps report quality counts accurate after a correction", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "I have chest pain", null);

    const [createdReport] = await db.select().from(report).limit(1);
    const items = await db
      .select()
      .from(reportItem)
      .where(eq(reportItem.reportId, createdReport.id));
    const unanswered = items.find((item) => item.status === "not_provided");
    expect(unanswered).toBeTruthy();

    const before = createdReport.quality;
    expect(before.verified).toBeLessThan(before.total);

    const correction = await correctReportItem(
      doctorA,
      unanswered!.id,
      "Severe chest pain for two days",
      "Doctor re-asked and patient confirmed over phone",
    );
    expect(correction.ok).toBe(true);

    const [after] = await db.select().from(report).where(eq(report.id, createdReport.id));
    expect(after.quality).toEqual({
      ...before,
      verified: before.verified + 1,
      notProvided: before.notProvided - 1,
    });
  });

  it("reports the rule's own severity when the red-flag event row is missing", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "I am vomiting continuously", null);

    const [createdReport] = await db.select().from(report).limit(1);
    // Simulate a degraded read path where the event row cannot be resolved.
    await db.delete(redFlagEvent);

    const detail = await getReportView(doctorA, createdReport.id);
    expect(detail?.redFlag).toEqual({
      ruleId: "persistent_vomiting",
      severity: "urgent",
    });
  });

  it("refuses further turns after completion", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "I have chest pain", null);

    const again = await submitTurn(token, "another answer", null);
    expect(again).toEqual({ ok: false, reason: "completed" });
  });

  it("refuses further turns after the patient stops, storing no utterance", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);

    const stopped = await submitTurn(token, "", null, "stop");
    expect(stopped.ok).toBe(true);
    if (!stopped.ok) return;
    expect(stopped.view.completed).toBe(true);

    const [session] = await db.select().from(interviewSession).limit(1);
    expect(session.status).toBe("abandoned");

    const before = await db.select().from(utterance);
    const auditsBefore = await db.select().from(auditEvent);
    const [beforeSession] = await db.select().from(interviewSession).limit(1);

    const again = await submitTurn(token, "one more answer", null);
    expect(again).toEqual({ ok: false, reason: "completed" });

    const after = await db.select().from(utterance);
    expect(after).toHaveLength(before.length);

    // The refusal must not rewrite the session: a stopped interview stays
    // abandoned, keeps its original completion time, and writes no audit
    // event for a transition that never happened.
    const [afterSession] = await db.select().from(interviewSession).limit(1);
    expect(afterSession.status).toBe("abandoned");
    expect(afterSession.completedAt?.toISOString()).toBe(beforeSession.completedAt?.toISOString());

    const auditsAfter = await db.select().from(auditEvent);
    expect(auditsAfter).toHaveLength(auditsBefore.length);
  });
});

describe("clinic isolation and audit", () => {
  it("hides a report from another clinic and refuses corrections", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "I have chest pain", null);

    const [createdReport] = await db.select().from(report).limit(1);
    const [item] = await db
      .select()
      .from((await import("@/db/schema")).reportItem)
      .limit(1);

    expect(await getReportView(doctorB, createdReport.id)).toBeNull();
    expect(await reviewReport(doctorB, createdReport.id)).toEqual({ ok: false });

    const correction = await correctReportItem(doctorB, item.id, "changed", "because");
    expect(correction.ok).toBe(false);

    const own = await getReportView(doctorA, createdReport.id);
    expect(own).not.toBeNull();
  });

  it("records a hash-chained audit trail", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "I have chest pain", null);

    const events = await db.select().from(auditEvent).orderBy(auditEvent.seq);

    expect(events.length).toBeGreaterThan(2);
    const chain = events.map(toAuditRecord);
    expect(verifyChain(chain).valid).toBe(true);
  });

  it("expires an invitation", async () => {
    const { token } = await newInvitation();
    await db
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitation.interviewSessionId, (await db.select().from(interviewSession).limit(1))[0].id));

    const view = await getInterviewView(token);
    expect(view).toEqual({ ok: false, reason: "expired" });
  });
});

describe("completion record", () => {
  it("completes a session with no eligible question instead of refusing forever", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "Three days of headache", null);

    // Drifted state: every question already asked, no current question — what
    // a crash between writes leaves behind. Before the fix, every further
    // turn was refused with a bare `completed` while the session stayed
    // in_progress forever: no report, no invitation consumption, no audit.
    const template = getTemplate("general");
    if (!template) throw new Error("general template missing");
    const [session] = await db.select().from(interviewSession).limit(1);
    await db
      .update(interviewSession)
      .set({
        currentQuestionId: null,
        askedQuestionIds: template.questions.map((entry) => entry.id),
      })
      .where(eq(interviewSession.id, session.id));

    const result = await submitTurn(token, "still fine", null);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.view.completed).toBe(true);
    expect(result.view.question).toBeNull();
    expect(result.view.reportReady).toBe(true);

    const [done] = await db.select().from(interviewSession).limit(1);
    expect(done.status).toBe("completed");
    expect(done.completedAt).toBeTruthy();

    const [invite] = await db.select().from(invitation).limit(1);
    expect(invite.consumedAt).toBeTruthy();

    expect(await db.select().from(report)).toHaveLength(1);

    const audits = await db.select().from(auditEvent).orderBy(auditEvent.seq);
    expect(audits.some((event) => event.action === "interview.completed")).toBe(true);
    expect(verifyChain(audits.map(toAuditRecord)).valid).toBe(true);
  });

  it("keeps the report and audit chain intact when the patient stops", async () => {
    const { token } = await newInvitation();
    await grantConsent(token, "en", null, null);
    await submitTurn(token, "Three days of headache", null);

    const stopped = await submitTurn(token, "", null, "stop");
    expect(stopped.ok).toBe(true);
    if (!stopped.ok) return;
    expect(stopped.view.completed).toBe(true);
    // The view must agree with the row: a stopped interview is abandoned,
    // not completed (this divergence is what showed the patient a
    // "report is ready" screen after pressing stop).
    expect(stopped.view.status).toBe("abandoned");
    expect(stopped.view.reportReady).toBe(true);

    const [session] = await db.select().from(interviewSession).limit(1);
    expect(session.status).toBe("abandoned");
    expect(session.completedAt).toBeTruthy();
    expect(await db.select().from(report)).toHaveLength(1);

    const audits = await db.select().from(auditEvent).orderBy(auditEvent.seq);
    expect(verifyChain(audits.map(toAuditRecord)).valid).toBe(true);
  });
});
