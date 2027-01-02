import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { patientFile } from "@/db/schema";
import { MAX_FILES } from "../file-limits";
import { holdActivePatient } from "./accounts";
import { appendAudit, appendAuditTx } from "./audit";
import { holdConsent } from "./consent";
import { isUuid } from "./doctors";
import { AppError } from "./errors";
import { takeRate } from "./rate-limit";
import { isOpenVisit, sharesHistory, wholeRecord, type WholeRecord } from "./records";
import { passOpens, reportPass } from "./report-pass";
import { readableAppointment } from "./review";
import { readUpload } from "./uploads";
import { assertVerified } from "./verification";

/**
 * All patients together. The database shares one disk with two weeks of its backups, each
 * kept twice, so every megabyte here takes about thirty there.
 */
const MAX_TOTAL_BYTES = 200 * 1024 * 1024;
/** How many files one account can open in an hour. Each one is read, unsealed and audited. */
const OPENINGS = 100;
/** Stands where a report's id stands in a pass: it opens the patient's files. */
const FILES = "files";

/** A file as a list shows it. Its content is read only when somebody opens it. */
const LISTED = {
  id: patientFile.id,
  name: patientFile.name,
  contentType: patientFile.contentType,
  sizeBytes: patientFile.sizeBytes,
  uploadedAt: patientFile.uploadedAt,
};

export interface PatientFile {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

/** Newest first. */
async function listFiles(patientId: string): Promise<PatientFile[]> {
  return db
    .select(LISTED)
    .from(patientFile)
    .where(eq(patientFile.patientId, patientId))
    .orderBy(desc(patientFile.uploadedAt), desc(patientFile.id));
}

/** How many there are, for a page that has not asked for the password. */
export async function countPatientFiles(patientId: string): Promise<number> {
  return db.$count(patientFile, eq(patientFile.patientId, patientId));
}

/**
 * Keeps a paper from an earlier doctor visit in the patient's record. It is never read
 * by the app, and never sent to the companies behind the questions and the voice.
 */
export async function addPatientFile(
  patientId: string,
  input: { filename: string; data: string },
): Promise<PatientFile> {
  await assertVerified(patientId);
  await takeRate(`file:${patientId}`, 30, 3600);
  const { filename, contentType, bytes } = readUpload(input);
  return db.transaction(async (tx) => {
    await holdActivePatient(tx, patientId);
    await holdConsent(tx, patientId);
    // One at a time for each patient, or two that arrive together both find room.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${patientId}))`);
    if ((await tx.$count(patientFile, eq(patientFile.patientId, patientId))) >= MAX_FILES)
      throw new AppError("too_many_files");
    const [all] = await tx
      .select({ bytes: sql<string>`coalesce(sum(${patientFile.sizeBytes}), 0)` })
      .from(patientFile);
    if (Number(all!.bytes) + bytes.length > MAX_TOTAL_BYTES) {
      throw new AppError("files_full", 503);
    }
    const [row] = await tx
      .insert(patientFile)
      .values({
        patientId,
        name: filename,
        contentType,
        sizeBytes: bytes.length,
        content: bytes,
      })
      .returning(LISTED);
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "file.added",
      subjectType: "patient_file",
      subjectId: row!.id,
    });
    return row!;
  });
}

/** Deletes one of the patient's own files for good, with or without their consent. */
export async function removePatientFile(
  patientId: string,
  fileId: string,
): Promise<void> {
  if (!isUuid(fileId)) throw new AppError("not_found", 404);
  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(patientFile)
      .where(and(eq(patientFile.id, fileId), eq(patientFile.patientId, patientId)))
      .returning({ id: patientFile.id });
    if (removed.length === 0) throw new AppError("not_found", 404);
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "file.removed",
      subjectType: "patient_file",
      subjectId: fileId,
    });
  });
}

/** The whole record with the patient's files, and the pass that opens them. */
export interface OwnRecord extends WholeRecord {
  files: PatientFile[];
  filesPass: string;
}

export async function openOwnRecord(
  patientId: string,
  password: string,
  options?: Parameters<typeof wholeRecord>[2],
): Promise<OwnRecord> {
  const record = await wholeRecord(patientId, password, options);
  return {
    ...record,
    files: await listFiles(patientId),
    filesPass: reportPass(patientId, FILES),
  };
}

async function contentOf(patientId: string, fileId: string) {
  const [row] = isUuid(fileId)
    ? await db
        .select({
          name: patientFile.name,
          contentType: patientFile.contentType,
          bytes: patientFile.content,
        })
        .from(patientFile)
        .where(and(eq(patientFile.id, fileId), eq(patientFile.patientId, patientId)))
    : [];
  if (!row) throw new AppError("not_found", 404);
  return row;
}

/** For the patient, with the pass that came with their opened record. */
export async function openOwnFile(patientId: string, fileId: string, pass: string) {
  if (!passOpens(pass, patientId, FILES)) throw new AppError("password_needed", 403);
  await takeRate(`file-open:${patientId}`, OPENINGS, 3600);
  const file = await contentOf(patientId, fileId);
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "file.viewed",
    subjectType: "patient_file",
    subjectId: fileId,
  });
  return file;
}

/**
 * Whose files the doctor may open from this visit, or null while they are closed. The rule
 * is the one for visits with other doctors (`sharesHistory`), and this visit itself has to
 * be open: the page of a completed one stays closed when the same patient books again.
 */
async function sharedFrom(doctorId: string, appointmentId: string, now: Date) {
  const visit = await readableAppointment(doctorId, appointmentId);
  const open = isOpenVisit(visit, now);
  return open && (await sharesHistory(doctorId, visit.patientId, now))
    ? visit.patientId
    : null;
}

/** The patient's files for the doctor of this visit, or null while they are closed. */
export async function filesForDoctor(
  doctorId: string,
  appointmentId: string,
  now: Date = new Date(),
): Promise<PatientFile[] | null> {
  const patientId = await sharedFrom(doctorId, appointmentId, now);
  return patientId ? listFiles(patientId) : null;
}

/** One file, opened by the doctor. Each opening is in the audit trail. */
export async function openDoctorsFile(
  doctorId: string,
  appointmentId: string,
  fileId: string,
  now: Date = new Date(),
) {
  const patientId = await sharedFrom(doctorId, appointmentId, now);
  if (!patientId) throw new AppError("not_found", 404);
  await takeRate(`file-open:${doctorId}`, OPENINGS, 3600);
  const file = await contentOf(patientId, fileId);
  await appendAudit({
    actorType: "doctor",
    actorId: doctorId,
    action: "file.viewed",
    subjectType: "patient_file",
    subjectId: fileId,
    metadata: { appointmentId },
  });
  return file;
}
