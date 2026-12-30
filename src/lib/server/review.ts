import { and, asc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, reportVersion } from "@/db/schema";
import { decryptString } from "@/lib/crypto";
import { awaitsPayment } from "@/packages/payments";
import { holdPatient } from "./accounts";
import { findAppointment } from "./appointments";
import { appendAudit, appendAuditTx } from "./audit";
import { assertApprovedDoctor } from "./doctors";
import { canTranslate, englishOf } from "./english";
import { AppError } from "./errors";
import { getPatientProfile } from "./profile";
import {
  applyEdits,
  latestVersion,
  lockReport,
  withWarning,
  writeVersion,
  type ReportContent,
} from "./reports";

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

/**
 * A paid visit whose clinical content this doctor may still read. A missed visit
 * gives no standing: its report may by now be another doctor's to edit.
 */
export async function readableAppointment(doctorId: string, appointmentId: string) {
  const row = await paidAppointment(doctorId, appointmentId);
  if (row.status === "missed") throw new AppError("not_found", 404);
  return row;
}

/** The visit page shows clinical details even when no report is attached. */
export async function auditVisitRead(doctorId: string, appointmentId: string) {
  const row = await readableAppointment(doctorId, appointmentId);
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "record.viewed",
    subjectType: "appointment",
    subjectId: row.id,
  });
}

/** The report as it stands now, beside the AI's first draft. */
export async function appointmentReport(doctorId: string, appointmentId: string) {
  const row = await readableAppointment(doctorId, appointmentId);
  const latest = row.submissionId ? await latestVersion(db, row.submissionId) : null;
  if (!latest) throw new AppError("no_report", 404);
  const versions = await db
    .select({
      authorId: reportVersion.authorId,
      contentCipher: reportVersion.contentCipher,
    })
    .from(reportVersion)
    .where(eq(reportVersion.submissionId, row.submissionId!))
    .orderBy(asc(reportVersion.version));
  const history = versions.map((version) => ({
    authorId: version.authorId,
    content: JSON.parse(decryptString(version.contentCipher)) as ReportContent,
  }));
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "report.viewed",
    subjectType: "symptom_submission",
    subjectId: row.submissionId,
  });
  const english = await englishOf(latest.row.submissionId);
  return {
    appointment: { id: row.id, startsAt: row.startsAt, status: row.status },
    patient: await getPatientProfile(row.patientId),
    reviewed: row.reviewedAt !== null,
    reviewedAt: row.reviewedAt,
    version: latest.row.version,
    // The English can have come after this version was written, at the doctor's request.
    content: withWarning(
      withOwnCorrections(latest.content, history, doctorId),
      Object.values(english),
    ),
    original: history[0]!.content,
    english,
    canTranslate: canTranslate(),
  };
}

/**
 * Keeps only the correction reasons this doctor wrote. A correction is carried
 * into later versions, so its author is whoever wrote the first version with it.
 */
function withOwnCorrections(
  content: ReportContent,
  history: { authorId: string | null; content: ReportContent }[],
  doctorId: string,
): ReportContent {
  return {
    ...content,
    items: content.items.map((item) => {
      if (!item.correction) return item;
      const written = JSON.stringify(item.correction);
      const first = history.find((version) =>
        version.content.items.some(
          (other) =>
            other.slot === item.slot && JSON.stringify(other.correction) === written,
        ),
      );
      if (first?.authorId === doctorId) return item;
      const { correction: _correction, ...rest } = item;
      return rest;
    }),
  };
}

/** Saves the doctor's edits as a new version and marks the report reviewed. */
export async function reviewReport(
  doctorId: string,
  appointmentId: string,
  edits: Record<string, unknown>,
  reasons?: Record<string, unknown>,
  /** The version the doctor was reading, so a newer one is never signed off unseen. */
  seenVersion?: number,
): Promise<void> {
  const row = await paidAppointment(doctorId, appointmentId);
  if (row.status === "missed") throw new AppError("not_confirmed", 409);
  const { submissionId } = row;
  if (!submissionId) throw new AppError("no_report", 404);

  await db.transaction(async (tx) => {
    await holdPatient(tx, row.patientId);
    await lockReport(tx, submissionId);
    const latest = await latestVersion(tx, submissionId);
    if (!latest) throw new AppError("no_report", 404);
    if (seenVersion !== undefined && seenVersion !== latest.row.version) {
      throw new AppError("report_changed", 409);
    }
    const content = applyEdits(latest.content, edits, "doctor", reasons);
    // Line names only: values and reasons are clinical and stay encrypted.
    const corrected = content.items
      .filter((item, index) => item !== latest.content.items[index])
      .map((item) => item.slot);
    const version = await writeVersion(tx, submissionId, "doctor", doctorId, content);
    // The visit can have been cancelled or marked as missed since it was read above.
    const changed = await tx
      .update(appointment)
      .set({ reviewedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(appointment.id, row.id),
          eq(appointment.doctorId, doctorId),
          notInArray(appointment.status, ["cancelled", "missed"]),
        ),
      )
      .returning({ id: appointment.id });
    if (changed.length === 0) throw new AppError("not_confirmed", 409);
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "report.reviewed",
      subjectType: "symptom_submission",
      subjectId: submissionId,
      metadata: { version: version.version, corrected },
    });
  });
}
