import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, doctorProfile, userAccount } from "@/db/schema";
import { appendAudit } from "./audit";
import { latestNote, latestPrescription } from "./consultation";
import { assertApprovedDoctor, isUuid } from "./doctors";
import { AppError } from "./errors";
import { getPatientProfile } from "./profile";
import { latestVersion, type ReportContent } from "./reports";

export interface RecordEntry {
  appointmentId: string;
  startsAt: Date;
  doctorName: string;
  specialty: string;
  registrationNumber: string;
  patientName: string;
  report: ReportContent | null;
  note: Awaited<ReturnType<typeof latestNote>>;
  prescription: Awaited<ReturnType<typeof latestPrescription>>;
}

/** The health record is a view of completed consultations, newest first. */
async function entries(patientId: string): Promise<RecordEntry[]> {
  const patient = await getPatientProfile(patientId);
  const rows = await db
    .select({
      appointmentId: appointment.id,
      startsAt: appointment.startsAt,
      submissionId: appointment.submissionId,
      reviewedAt: appointment.reviewedAt,
      doctorName: userAccount.fullName,
      specialty: doctorProfile.specialty,
      registrationNumber: doctorProfile.registrationNumber,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(and(eq(appointment.patientId, patientId), eq(appointment.status, "completed")))
    .orderBy(desc(appointment.startsAt));

  return Promise.all(
    rows.map(async ({ submissionId, reviewedAt, ...row }) => ({
      ...row,
      patientName: patient.fullName,
      report:
        submissionId && reviewedAt
          ? ((await latestVersion(db, submissionId))?.content ?? null)
          : null,
      note: await latestNote(row.appointmentId),
      prescription: await latestPrescription(row.appointmentId),
    })),
  );
}

export async function healthRecord(patientId: string): Promise<RecordEntry[]> {
  const records = await entries(patientId);
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
  });
  return records;
}

/** A doctor reads a patient's past only while holding an appointment with them. */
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
            inArray(appointment.status, ["confirmed", "completed"]),
          ),
        )
        .limit(1)
    : [];
  if (!link) throw new AppError("not_found", 404);
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
  });
  return {
    patient: await getPatientProfile(patientId),
    records: await entries(patientId),
  };
}
