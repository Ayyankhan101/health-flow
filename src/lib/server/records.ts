import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  doctorProfile,
  symptomSubmission,
  userAccount,
  utterance,
  type AppointmentStatus,
  type SubmissionStatus,
} from "@/db/schema";
import { decryptString } from "@/lib/crypto";
import type { English } from "@/lib/english";
import { awaitsPayment } from "@/packages/payments";
import { verifyPassword } from "@/packages/tenancy";
import { callClosesAt } from "./appointments";
import { appendAudit } from "./audit";
import { activeConsent } from "./consent";
import { latestNote, latestPrescription } from "./consultation";
import { assertApprovedDoctor, isUuid } from "./doctors";
import { canTranslate, englishOf } from "./english";
import { AppError } from "./errors";
import { getPatientProfile, type PatientProfile } from "./profile";
import { clearRate, takeRate } from "./rate-limit";
import { latestVersion, withoutCorrections, type ReportContent } from "./reports";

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

/** The same visit as a doctor reads it. */
export interface DoctorRecordEntry extends RecordEntry {
  /** The patient's words in English, as far as they were translated. */
  english: English;
}

async function recordedReport(submissionId: string): Promise<ReportContent | null> {
  const latest = await latestVersion(db, submissionId);
  return latest ? withoutCorrections(latest.content) : null;
}

/**
 * What a doctor reads of a patient's past: completed consultations, newest first,
 * never one still waiting for payment. Other doctors' consultations are in it only when
 * `shared`, which `sharesHistory` decides.
 */
async function entries(
  patientId: string,
  doctorId: string,
  shared: boolean,
): Promise<DoctorRecordEntry[]> {
  const patient = await getPatientProfile(patientId);
  const rows = await db
    .select({
      appointmentId: appointment.id,
      startsAt: appointment.startsAt,
      submissionId: appointment.submissionId,
      reviewedAt: appointment.reviewedAt,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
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
        eq(appointment.status, "completed"),
        shared ? undefined : eq(appointment.doctorId, doctorId),
      ),
    )
    .orderBy(desc(appointment.startsAt));

  const open = rows.filter((row) => !awaitsPayment(row));
  return Promise.all(
    open.map(
      async ({ submissionId, reviewedAt, paymentDue: _d, paidAt: _p, ...row }) => ({
        ...row,
        patientName: patient.fullName,
        report: submissionId && reviewedAt ? await recordedReport(submissionId) : null,
        english: submissionId && reviewedAt ? await englishOf(submissionId) : {},
        note: await latestNote(row.appointmentId),
        prescription: await latestPrescription(row.appointmentId),
      }),
    ),
  );
}

/** One appointment on the patient's own record, whatever became of it. */
export interface RecordAppointment extends RecordEntry {
  status: AppointmentStatus;
  hasReport: boolean;
  reviewed: boolean;
}

/** One run through the intake, kept even when it was never finished or was replaced. */
export interface RecordIntake {
  submissionId: string;
  status: SubmissionStatus;
  startedAt: Date;
  submittedAt: Date | null;
  /** The latest report, if one was written. */
  report: ReportContent | null;
  /** The patient's own opening words, for an intake that has no report. */
  words: string | null;
  /** Some appointment has held the report, so a doctor was able to read it. */
  sent: boolean;
  /** A confirmed or completed appointment holds the report now. */
  live: boolean;
  /** The doctor of that appointment cannot open it before the visit is paid. */
  awaitsPayment: boolean;
  /** The doctor of the appointment holding it now has checked it; with none, any doctor has. */
  reviewed: boolean;
}

export interface PatientRecord {
  /** The day the account was created: where the patient's log begins. */
  joinedAt: Date;
  appointments: RecordAppointment[];
  intakes: RecordIntake[];
}

/** Every appointment the patient has had, with notes and medicines once completed. */
async function appointmentList(patientId: string): Promise<RecordAppointment[]> {
  const patient = await getPatientProfile(patientId);
  const rows = await db
    .select({
      appointmentId: appointment.id,
      startsAt: appointment.startsAt,
      status: appointment.status,
      submissionId: appointment.submissionId,
      reviewedAt: appointment.reviewedAt,
      doctorName: userAccount.fullName,
      specialty: doctorProfile.specialty,
      registrationNumber: doctorProfile.registrationNumber,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(eq(appointment.patientId, patientId))
    .orderBy(desc(appointment.startsAt));

  return Promise.all(
    rows.map(async ({ submissionId, reviewedAt, ...row }) => {
      const completed = row.status === "completed";
      return {
        ...row,
        patientName: patient.fullName,
        hasReport: submissionId !== null,
        reviewed: reviewedAt !== null,
        report: submissionId && reviewedAt ? await recordedReport(submissionId) : null,
        note: completed ? await latestNote(row.appointmentId) : null,
        prescription: completed ? await latestPrescription(row.appointmentId) : null,
      };
    }),
  );
}

/** Every intake the patient has started, newest first. */
async function intakeList(patientId: string): Promise<RecordIntake[]> {
  const rows = await db
    .select({
      submissionId: symptomSubmission.id,
      status: symptomSubmission.status,
      startedAt: symptomSubmission.createdAt,
      submittedAt: symptomSubmission.submittedAt,
      // Plain names: drizzle drops table names inside a select of one table, which
      // would make `id` here mean the appointment's.
      reviewed: sql<boolean>`coalesce(
        (select a.reviewed_at is not null from appointment a
          where a.submission_id = symptom_submission.id
            and a.status in ('confirmed', 'completed') limit 1),
        exists (select 1 from appointment a
          where a.submission_id = symptom_submission.id and a.reviewed_at is not null)
      )`,
      sent: sql<boolean>`exists (
        select 1 from appointment a where a.submission_id = symptom_submission.id
      )`,
      live: sql<boolean>`exists (
        select 1 from appointment a
        where a.submission_id = symptom_submission.id
          and a.status in ('confirmed', 'completed')
      )`,
    })
    .from(symptomSubmission)
    .where(eq(symptomSubmission.patientId, patientId))
    .orderBy(desc(symptomSubmission.createdAt));
  const visits = await db
    .select({
      submissionId: appointment.submissionId,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
    })
    .from(appointment)
    .where(
      and(
        eq(appointment.patientId, patientId),
        inArray(appointment.status, ["confirmed", "completed"]),
      ),
    );
  const unpaid = new Set(
    visits.filter((visit) => awaitsPayment(visit)).map((visit) => visit.submissionId),
  );

  return Promise.all(
    rows.map(async (row) => {
      const report = await recordedReport(row.submissionId);
      const [first] = report
        ? []
        : await db
            .select({ textCipher: utterance.textCipher })
            .from(utterance)
            .where(eq(utterance.submissionId, row.submissionId))
            .orderBy(asc(utterance.seq))
            .limit(1);
      return {
        ...row,
        awaitsPayment: unpaid.has(row.submissionId),
        report,
        words: first ? decryptString(first.textCipher) : null,
      };
    }),
  );
}

/**
 * Everything the patient has done on their account, from sign-up on: appointments
 * of every status and every intake. Only the patient's own; a doctor reads
 * `patientHistory` instead.
 */
export async function healthRecord(patientId: string): Promise<PatientRecord> {
  const [account] = await db
    .select({ joinedAt: userAccount.createdAt })
    .from(userAccount)
    .where(eq(userAccount.id, patientId));
  if (!account) throw new AppError("not_found", 404);
  const record = {
    joinedAt: account.joinedAt,
    appointments: await appointmentList(patientId),
    intakes: await intakeList(patientId),
  };
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
  });
  return record;
}

/** The record as the patient gets it once the password was given. */
export interface WholeRecord extends PatientRecord {
  /** The moment it was opened: where the record ends. */
  until: Date;
  patient: Pick<PatientProfile, "fullName" | "dateOfBirth" | "knownConditions">;
}

/**
 * The patient's record from the day of the account until now, for the patient who gives
 * their password again. A visit still to come is not part of the history yet; the health
 * records page lists it all the same, with `coming`.
 */
export async function wholeRecord(
  patientId: string,
  password: string,
  { now = new Date(), coming = false }: { now?: Date; coming?: boolean } = {},
): Promise<WholeRecord> {
  const tries = `whole-record:${patientId}`;
  await takeRate(tries, 10, 900);
  const [account] = await db
    .select({ passwordHash: userAccount.passwordHash })
    .from(userAccount)
    .where(and(eq(userAccount.id, patientId), eq(userAccount.role, "patient")));
  if (!account) throw new AppError("not_found", 404);
  if (!(await verifyPassword(password, account.passwordHash))) {
    throw new AppError("wrong_password", 403);
  }
  // Opening is not remembered, so the patient may well open it many times.
  await clearRate(tries);

  const { fullName, dateOfBirth, knownConditions } = await getPatientProfile(patientId);
  const record = await healthRecord(patientId);
  return {
    ...record,
    until: now,
    patient: { fullName, dateOfBirth, knownConditions },
    // A doctor can complete a visit a little before its time.
    appointments: record.appointments.filter(
      (entry) => coming || entry.status === "completed" || entry.startsAt <= now,
    ),
  };
}

/** This doctor's visits with the patient that stand and are not waiting for payment. */
async function visitsHeld(doctorId: string, patientId: string) {
  if (!isUuid(patientId)) return [];
  const rows = await db
    .select({
      status: appointment.status,
      startsAt: appointment.startsAt,
      durationMinutes: appointment.durationMinutes,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
    })
    .from(appointment)
    .where(
      and(
        eq(appointment.doctorId, doctorId),
        eq(appointment.patientId, patientId),
        inArray(appointment.status, ["confirmed", "completed"]),
      ),
    );
  return rows.filter((row) => !awaitsPayment(row));
}

/**
 * A doctor may open a patient's history page while they hold a visit with them, coming
 * or completed. How much it shows is up to `sharesHistory`.
 */
export async function canReadHistory(
  doctorId: string,
  patientId: string,
): Promise<boolean> {
  return (await visitsHeld(doctorId, patientId)).length > 0;
}

/** From the booking until the visit is completed, or its call has closed. */
async function hasOpenVisit(doctorId: string, patientId: string, now: Date) {
  return (await visitsHeld(doctorId, patientId)).some(
    (row) => row.status === "confirmed" && now <= callClosesAt(row),
  );
}

/**
 * Whether this doctor may read the patient's visits with other doctors: only for the
 * length of their own visit, and only while the patient's consent stands.
 */
export async function sharesHistory(
  doctorId: string,
  patientId: string,
  now: Date = new Date(),
): Promise<boolean> {
  return (
    (await hasOpenVisit(doctorId, patientId, now)) &&
    Boolean(await activeConsent(patientId))
  );
}

/**
 * The patient's profile as this doctor may read it. Known conditions are health history
 * that the patient goes on editing, so they too close with the doctor's visit.
 */
export async function patientForDoctor(
  doctorId: string,
  patientId: string,
  now: Date = new Date(),
): Promise<Omit<PatientProfile, "knownConditions"> & { knownConditions: string | null }> {
  const profile = await getPatientProfile(patientId);
  if (await hasOpenVisit(doctorId, patientId, now)) return profile;
  return { ...profile, knownConditions: null };
}

/**
 * Whether the history page has a completed visit to show this doctor: their own, or
 * any while the others are shared. It counts rows and reads nothing clinical.
 */
export async function hasHistory(
  doctorId: string,
  patientId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!isUuid(patientId)) return false;
  const shared = await sharesHistory(doctorId, patientId, now);
  const visits = await db
    .select({ paymentDue: appointment.paymentDue, paidAt: appointment.paidAt })
    .from(appointment)
    .where(
      and(
        eq(appointment.patientId, patientId),
        eq(appointment.status, "completed"),
        shared ? undefined : eq(appointment.doctorId, doctorId),
      ),
    );
  return visits.some((row) => !awaitsPayment(row));
}

/**
 * What a doctor reads of a patient's past: their own completed visits, and those with
 * other doctors while `sharesHistory` allows it.
 */
export async function patientHistory(
  doctorId: string,
  patientId: string,
  now: Date = new Date(),
) {
  await assertApprovedDoctor(db, doctorId);
  if (!(await canReadHistory(doctorId, patientId))) {
    throw new AppError("not_found", 404);
  }
  const shared = await sharesHistory(doctorId, patientId, now);
  const records = await entries(patientId, doctorId, shared);
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "record.viewed",
    subjectType: "user_account",
    subjectId: patientId,
    metadata: { entries: records.length, shared },
  });
  return {
    patient: await patientForDoctor(doctorId, patientId, now),
    records,
    shared,
    /** Says which of the two reasons keeps other doctors' visits closed. */
    consented: Boolean(await activeConsent(patientId)),
    canTranslate: canTranslate(),
  };
}
