import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, interviewSession, patient } from "@/db/schema";
import { isLocale, isTemplateId } from "@/packages/clinical-protocol";
import { createToken, invitationExpiry } from "@/packages/tenancy";
import { appendAuditTx } from "./audit";
import { createInvitation } from "./interviews";
import type { CurrentPatient } from "./patient-auth";

/**
 * Errors are stable codes, not English sentences (same rule as auth and
 * booking): the client maps each code to localized copy per locale.
 */
export type DraftError = "appointment_not_found" | "invalid_template" | "already_finished";

export type DraftResult<T> = { ok: true } & T | { ok: false; error: DraftError };

/** A session in one of these states is over: never resumed, never re-opened. */
export const FINISHED_STATUSES = new Set(["completed", "escalated", "abandoned"]);

/**
 * Phase 4: open the AI draft of the problem for one of the account's own
 * appointments. Booking deliberately created no session — an interview is
 * still reached through an invitation (CONTEXT.md, ADR-0003), so this mints
 * the session on first open and a fresh invitation token every time: the raw
 * token is returned once and only its hash is stored, so a returning patient
 * gets a new usable token for the same session. The finished session is
 * refused; its report already exists.
 */
export async function openDraft(
  account: CurrentPatient,
  input: { appointmentId: string; templateId: string; locale: string },
): Promise<DraftResult<{ token: string }>> {
  if (!isTemplateId(input.templateId)) {
    return { ok: false, error: "invalid_template" };
  }

  const [owned] = await db
    .select({ id: appointment.id, clinicId: appointment.clinicId })
    .from(appointment)
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .where(and(eq(appointment.id, input.appointmentId), eq(patient.accountId, account.id)))
    .limit(1);
  if (!owned) {
    return { ok: false, error: "appointment_not_found" };
  }

  const locale = isLocale(input.locale) ? input.locale : "en";

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: interviewSession.id, status: interviewSession.status })
      .from(interviewSession)
      .where(eq(interviewSession.appointmentId, owned.id))
      .limit(1);

    if (existing && FINISHED_STATUSES.has(existing.status)) {
      return { ok: false, error: "already_finished" };
    }

    let sessionId = existing?.id;
    if (!sessionId) {
      const [created] = await tx
        .insert(interviewSession)
        .values({
          appointmentId: owned.id,
          templateId: input.templateId,
          locale,
        })
        .returning({ id: interviewSession.id });
      sessionId = created.id;

      await appendAuditTx(tx, {
        clinicId: owned.clinicId,
        actorType: "patient",
        actorId: account.id,
        action: "interview.created",
        subjectType: "interview_session",
        subjectId: sessionId,
        metadata: { appointmentId: owned.id, templateId: input.templateId },
      });
    }

    const token = createToken();
    await createInvitation(tx, sessionId, token, invitationExpiry());

    return { ok: true as const, token };
  });
}
