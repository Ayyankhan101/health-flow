import { and, eq, inArray, like, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  consentRecord,
  rateLimit,
  slotValue,
  symptomSubmission,
  userAccount,
  utterance,
} from "@/db/schema";
import { verifyPassword } from "@/packages/tenancy";
import { appendAuditTx } from "./audit";
import { OVERRUN_MS } from "./call";
import { AppError } from "./errors";
import { notify } from "./notifications";
import { consumeRateLimit } from "./rate-limit";

/**
 * Deletes a patient and everything stored about them, at their own request. The audit
 * trail keeps that it happened, under an id that no longer leads to a person. The order
 * matters: the database refuses to drop a consent that answers still depend on.
 */
export async function removePatientAccount(
  patientId: string,
  password: string,
): Promise<void> {
  const limit = await consumeRateLimit(`remove:${patientId}`, 5, 900);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  await db.transaction(async (tx) => {
    // Holding the account row stops a booking or a new intake arriving halfway through.
    const [account] = await tx
      .select({ passwordHash: userAccount.passwordHash })
      .from(userAccount)
      .where(and(eq(userAccount.id, patientId), eq(userAccount.role, "patient")))
      .for("update");
    if (!account) throw new AppError("not_found", 404);
    if (!(await verifyPassword(password, account.passwordHash))) {
      throw new AppError("wrong_password", 403);
    }

    const callsStillOpen = new Date(Date.now() - OVERRUN_MS).toISOString();
    const waiting = await tx
      .select({ doctorId: appointment.doctorId })
      .from(appointment)
      .where(
        and(
          eq(appointment.patientId, patientId),
          eq(appointment.status, "confirmed"),
          // Until the call closes, so a doctor on the call is told too.
          sql`${appointment.startsAt} + ${appointment.durationMinutes} * interval '1 minute' > ${callsStillOpen}::timestamptz`,
        ),
      );
    // Without the appointment's id, or the notice would be deleted with it.
    for (const { doctorId } of waiting) {
      await notify(tx, { userId: doctorId, kind: "patient_removed" });
    }

    const submissions = tx
      .select({ id: symptomSubmission.id })
      .from(symptomSubmission)
      .where(eq(symptomSubmission.patientId, patientId));
    // Takes the notes, prescriptions, payments, call signals and notices with it.
    await tx.delete(appointment).where(eq(appointment.patientId, patientId));
    await tx.delete(slotValue).where(inArray(slotValue.submissionId, submissions));
    await tx.delete(utterance).where(inArray(utterance.submissionId, submissions));
    // Takes every version of the reports with it.
    await tx.delete(symptomSubmission).where(eq(symptomSubmission.patientId, patientId));
    await tx.delete(consentRecord).where(eq(consentRecord.patientId, patientId));
    await tx.delete(rateLimit).where(like(rateLimit.key, `%:${patientId}`));
    // Takes the profile, sessions, contact codes and notices with it.
    await tx.delete(userAccount).where(eq(userAccount.id, patientId));

    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "account.removed",
      subjectType: "user_account",
      subjectId: patientId,
    });
  });
}
