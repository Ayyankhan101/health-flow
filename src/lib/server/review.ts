import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, reportVersion } from "@/db/schema";
import { decryptString } from "@/lib/crypto";
import { awaitsPayment } from "@/packages/payments";
import { findAppointment } from "./appointments";
import { appendAudit, appendAuditTx } from "./audit";
import { assertApprovedDoctor } from "./doctors";
import { AppError } from "./errors";
import { getPatientProfile } from "./profile";
import { applyEdits, latestVersion, writeVersion, type ReportContent } from "./reports";

/** An appointment this doctor holds; a cancelled one opens nothing. */
export async function doctorsAppointment(doctorId: string, appointmentId: string) {
  await assertApprovedDoctor(db, doctorId);
  const row = await findAppointment(appointmentId);
  if (row.doctorId !== doctorId || row.status === "cancelled") {
    throw new AppError("not_found", 404);
  }
  return row;
}

/**
 * An appointment this doctor holds that is not waiting for payment. Everything the
 * patient wrote or the doctor records goes through here: until payment the doctor
 * has the time slot and nothing else.
 */
export async function paidAppointment(doctorId: string, appointmentId: string) {
  const row = await doctorsAppointment(doctorId, appointmentId);
  if (awaitsPayment(row)) throw new AppError("payment_required", 402);
  return row;
}

/** The report as it stands now, beside the AI's first draft. */
export async function appointmentReport(doctorId: string, appointmentId: string) {
  const row = await paidAppointment(doctorId, appointmentId);
  const latest = row.submissionId ? await latestVersion(db, row.submissionId) : null;
  if (!latest) throw new AppError("no_report", 404);
  const [first] = await db
    .select({ contentCipher: reportVersion.contentCipher })
    .from(reportVersion)
    .where(eq(reportVersion.submissionId, row.submissionId!))
    .orderBy(asc(reportVersion.version))
    .limit(1);
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "report.viewed",
    subjectType: "symptom_submission",
    subjectId: row.submissionId,
  });
  return {
    appointment: { id: row.id, startsAt: row.startsAt, status: row.status },
    patient: await getPatientProfile(row.patientId),
    reviewed: row.reviewedAt !== null,
    reviewedAt: row.reviewedAt,
    version: latest.row.version,
    content: latest.content,
    original: JSON.parse(decryptString(first!.contentCipher)) as ReportContent,
  };
}

/** Saves the doctor's edits as a new version and marks the report reviewed. */
export async function reviewReport(
  doctorId: string,
  appointmentId: string,
  edits: Record<string, unknown>,
): Promise<void> {
  const row = await paidAppointment(doctorId, appointmentId);
  if (row.status === "missed") throw new AppError("not_confirmed", 409);
  const { submissionId } = row;
  if (!submissionId) throw new AppError("no_report", 404);

  await db.transaction(async (tx) => {
    const latest = await latestVersion(tx, submissionId);
    if (!latest) throw new AppError("no_report", 404);
    const content = applyEdits(latest.content, edits, "doctor");
    const version = await writeVersion(tx, submissionId, "doctor", doctorId, content);
    await tx
      .update(appointment)
      .set({ reviewedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(appointment.id, row.id), eq(appointment.doctorId, doctorId)));
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "report.reviewed",
      subjectType: "symptom_submission",
      subjectId: submissionId,
      metadata: { version: version.version },
    });
  });
}
