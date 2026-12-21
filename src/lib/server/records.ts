import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  doctorProfile,
  symptomSubmission,
  userAccount,
  type AppointmentStatus,
} from "@/db/schema";
import { appendAudit } from "./audit";
import { activeConsent } from "./consent";
import { latestNote, latestPrescription } from "./consultation";
import { assertApprovedDoctor, isUuid } from "./doctors";
import { AppError } from "./errors";
import { getPatientProfile } from "./profile";
import { latestVersion, type ReportContent } from "./reports";

/** The day the patient's log began: their account was created. */
export interface AccountEntry {
  kind: "account";
  at: Date;
}

/** An AI symptom intake that was submitted but never attached to a booked visit. */
export interface SymptomEntry {
  kind: "symptoms";
  at: Date;
  submissionId: string;
  appointmentId: null;
  report: ReportContent;
}

/** One booked visit: who, when, what the patient reported, and what the doctor wrote. */
export interface VisitEntry {
  kind: "visit";
  at: Date;
  appointmentId: string;
  startsAt: Date;
  status: AppointmentStatus;
  paid: boolean;
  reviewed: boolean;
  doctorId: string;
  doctorName: string;
  specialty: string;
  registrationNumber: string;
  patientName: string;
  report: ReportContent | null;
  note: Awaited<ReturnType<typeof latestNote>>;
  prescription: Awaited<ReturnType<typeof latestPrescription>>;
}

export type LogEntry = AccountEntry | SymptomEntry | VisitEntry;

/** Who is reading: the patient themself, or a doctor (with or without the patient's sharing consent). */
type Reader = { role: "patient" } | { role: "doctor"; doctorId: string; shared: boolean };

/**
 * Everything on one patient's log, newest first. A doctor only ever sees visits that
 * were paid for (the report only reaches a doctor after payment), and sees other
 * doctors' visits only while the patient's consent to sharing stands.
 */
async function buildLog(patientId: string, reader: Reader): Promise<LogEntry[]> {
  const [account] = await db
    .select({ fullName: userAccount.fullName, createdAt: userAccount.createdAt })
    .from(userAccount)
    .where(eq(userAccount.id, patientId));
  if (!account) throw new AppError("not_found", 404);

  const visitRows = await db
    .select({
      appointmentId: appointment.id,
      startsAt: appointment.startsAt,
      status: appointment.status,
      submissionId: appointment.submissionId,
      reviewedAt: appointment.reviewedAt,
      paidAt: appointment.paidAt,
      doctorId: appointment.doctorId,
      doctorName: userAccount.fullName,
      specialty: doctorProfile.specialty,
      registrationNumber: doctorProfile.registrationNumber,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(
      and(
        eq(appointment.patientId, patientId),
        reader.role === "doctor" ? isNotNull(appointment.paidAt) : undefined,
      ),
    )
    .orderBy(desc(appointment.startsAt));

  const visible = visitRows.filter(
    (row) =>
      reader.role === "patient" || reader.shared || row.doctorId === reader.doctorId,
  );

  const visits: VisitEntry[] = await Promise.all(
    visible.map(async ({ submissionId, reviewedAt, paidAt, ...row }) => ({
      ...row,
      kind: "visit" as const,
      at: row.startsAt,
      paid: paidAt !== null,
      reviewed: reviewedAt !== null,
      patientName: account.fullName,
      report: submissionId
        ? ((await latestVersion(db, submissionId))?.content ?? null)
        : null,
      note: await latestNote(row.appointmentId),
      prescription: await latestPrescription(row.appointmentId),
    })),
  );

  const alone =
    reader.role === "patient" || reader.shared
      ? await db
          .select({
            id: symptomSubmission.id,
            at: sql<Date>`coalesce(${symptomSubmission.submittedAt}, ${symptomSubmission.createdAt})`,
          })
          .from(symptomSubmission)
          .where(
            and(
              eq(symptomSubmission.patientId, patientId),
              eq(symptomSubmission.status, "submitted"),
              sql`not exists (
                select 1 from ${appointment}
                where ${appointment.submissionId} = ${symptomSubmission.id}
              )`,
            ),
          )
          .orderBy(asc(symptomSubmission.createdAt))
      : [];
  const symptoms: SymptomEntry[] = (
    await Promise.all(
      alone.map(async (row) => {
        const latest = await latestVersion(db, row.id);
        return latest
          ? [
              {
                kind: "symptoms" as const,
                at: new Date(row.at),
                submissionId: row.id,
                appointmentId: null,
                report: latest.content,
              },
            ]
          : [];
      }),
    )
  ).flat();

  return [
    ...visits,
    ...symptoms,
    { kind: "account" as const, at: account.createdAt },
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** The patient's own log: every intake and every visit since they joined. */
export async function healthRecord(patientId: string): Promise<LogEntry[]> {
  const log = await buildLog(patientId, { role: "patient" });
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
  });
  return log;
}

/**
 * A doctor reads a patient's log only while holding a paid appointment with them.
 * The earlier doctors, their prescriptions and assessments are included while the
 * patient's consent to sharing stands.
 */
export async function patientHistory(doctorId: string, patientId: string) {
  await assertApprovedDoctor(db, doctorId);
  const [link] = isUuid(patientId)
    ? await db
        .select({ id: appointment.id })
        .from(appointment)
        .where(
          and(
            eq(appointment.doctorId, doctorId),
            eq(appointment.patientId, patientId),
            isNotNull(appointment.paidAt),
            inArray(appointment.status, ["confirmed", "completed"]),
          ),
        )
        .limit(1)
    : [];
  if (!link) throw new AppError("not_found", 404);

  const shared = Boolean(await activeConsent(patientId));
  const log = await buildLog(patientId, { role: "doctor", doctorId, shared });
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
    metadata: { entries: log.length, shared },
  });
  return { patient: await getPatientProfile(patientId), log, shared };
}
