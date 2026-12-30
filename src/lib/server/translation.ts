import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { symptomSubmission } from "@/db/schema";
import { createEnglishTranslator, type EnglishTranslator } from "@/packages/llm";
import { awaitsPayment } from "@/packages/payments";
import { findAppointment } from "./appointments";
import { appendAuditTx } from "./audit";
import { activeConsent, holdConsent } from "./consent";
import { assertApprovedDoctor } from "./doctors";
import { englishOf, isInEnglish, keepEnglish, translateMissing } from "./english";
import { AppError } from "./errors";
import { consumeRateLimit } from "./rate-limit";
import { canReadHistory } from "./records";
import { latestVersion, lockReport, withWarning } from "./reports";
import { readableAppointment } from "./review";

/**
 * A visit whose report this doctor may read: their own, or a finished one of the same
 * patient that is shared with them. The same rule as `patientHistory`.
 */
async function visitInReach(doctorId: string, appointmentId: string) {
  await assertApprovedDoctor(db, doctorId);
  const row = await findAppointment(appointmentId);
  if (row.doctorId === doctorId) return readableAppointment(doctorId, appointmentId);
  const shared =
    row.status === "completed" &&
    row.reviewedAt !== null &&
    !awaitsPayment(row) &&
    (await canReadHistory(doctorId, row.patientId)) &&
    (await activeConsent(row.patientId));
  if (!shared) throw new AppError("not_found", 404);
  return row;
}

/** Fills in the English that was not there when the patient sent the report. */
export async function translateReport(
  doctorId: string,
  appointmentId: string,
  translator: EnglishTranslator | null = createEnglishTranslator(),
): Promise<void> {
  const { submissionId, patientId } = await visitInReach(doctorId, appointmentId);
  const latest = submissionId ? await latestVersion(db, submissionId) : null;
  if (!submissionId || !latest) throw new AppError("no_report", 404);
  // Reading it goes on without consent; sending it to the AI service does not.
  if (!(await activeConsent(patientId))) throw new AppError("consent_withdrawn", 403);
  const known = await englishOf(submissionId);
  if (isInEnglish(latest.content, known)) return;
  if (!translator) throw new AppError("translation_failed", 503);
  const limit = await consumeRateLimit(`english:${doctorId}`, 20, 24 * 60 * 60);
  if (!limit.allowed) throw new AppError("translation_limit", 429);
  const made = await translateMissing(latest.content, known, translator).catch(
    (error: unknown) => {
      console.error(
        "translation failed",
        error instanceof Error ? error.message.slice(0, 80) : "unknown",
      );
      throw new AppError("translation_failed", 502);
    },
  );

  await db.transaction(async (tx) => {
    await lockReport(tx, submissionId);
    // The consent may have been withdrawn while the service translated.
    await holdConsent(tx, patientId, "consent_withdrawn");
    const { content } = (await latestVersion(tx, submissionId))!;
    const english = await keepEnglish(tx, submissionId, content, made);
    // The doctor's list of visits reads the warning from here.
    const { redFlag } = withWarning(content, Object.values(english));
    if (redFlag) {
      await tx
        .update(symptomSubmission)
        .set({ redFlagRuleId: redFlag.ruleId })
        .where(eq(symptomSubmission.id, submissionId));
    }
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "report.translated",
      subjectType: "symptom_submission",
      subjectId: submissionId,
    });
  });
}
