import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, consultationNote, prescription } from "@/db/schema";
import { decryptString, encryptString } from "@/lib/crypto";
import { holdPatient } from "./accounts";
import { callOpensAt } from "./appointments";
import { appendAuditTx, type Tx } from "./audit";
import { holdApprovedDoctor } from "./doctors";
import { AppError } from "./errors";
import { notify } from "./notifications";
import { doctorsAppointment, paidAppointment } from "./review";

const MAX_NOTE = 5000;
const MAX_ITEMS = 20;

export interface NoteContent {
  notes: string;
  assessment: string;
  followUp: string;
}

export interface PrescriptionItem {
  medicine: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

function noteContent(input: Partial<Record<keyof NoteContent, unknown>>): NoteContent {
  const read = (value: unknown) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (text.length > MAX_NOTE) throw new AppError("invalid_note");
    return text;
  };
  const content = {
    notes: read(input.notes),
    assessment: read(input.assessment),
    followUp: read(input.followUp),
  };
  if (!content.notes) throw new AppError("invalid_note");
  return content;
}

/** Every line needs its four parts; only the instructions are optional. */
function prescriptionItems(input: unknown): PrescriptionItem[] {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > MAX_ITEMS) {
    throw new AppError("invalid_prescription");
  }
  return input.map((raw) => {
    const read = (key: keyof PrescriptionItem, max = 200) => {
      const value: unknown = (raw as Record<string, unknown> | null)?.[key];
      const text = typeof value === "string" ? value.trim() : "";
      if (text.length > max) throw new AppError("invalid_prescription");
      return text;
    };
    const item = {
      medicine: read("medicine"),
      dose: read("dose"),
      frequency: read("frequency"),
      duration: read("duration"),
    };
    if (Object.values(item).some((value) => !value)) {
      throw new AppError("invalid_prescription");
    }
    const instructions = read("instructions", 500);
    return instructions ? { ...item, instructions } : item;
  });
}

export async function latestNote(appointmentId: string) {
  const [row] = await db
    .select()
    .from(consultationNote)
    .where(eq(consultationNote.appointmentId, appointmentId))
    .orderBy(desc(consultationNote.version))
    .limit(1);
  if (!row) return null;
  return {
    ...(JSON.parse(decryptString(row.contentCipher)) as NoteContent),
    version: row.version,
    writtenAt: row.createdAt,
  };
}

async function lastPrescription(source: Tx | typeof db, appointmentId: string) {
  const [row] = await source
    .select()
    .from(prescription)
    .where(eq(prescription.appointmentId, appointmentId))
    .orderBy(desc(prescription.version))
    .limit(1);
  if (!row) return null;
  const { items } = JSON.parse(decryptString(row.contentCipher)) as {
    items: PrescriptionItem[];
  };
  // A version with no medicines is the doctor taking the prescription back.
  return { items, version: row.version, issuedAt: row.createdAt };
}

export const latestPrescription = (appointmentId: string) =>
  lastPrescription(db, appointmentId);

/** Appended, never updated: what was issued before stays on record. */
async function addNote(
  tx: Tx,
  appointmentId: string,
  doctorId: string,
  content: NoteContent,
) {
  const [last] = await tx
    .select({ version: consultationNote.version })
    .from(consultationNote)
    .where(eq(consultationNote.appointmentId, appointmentId))
    .orderBy(desc(consultationNote.version))
    .limit(1);
  const version = (last?.version ?? 0) + 1;
  await tx.insert(consultationNote).values({
    appointmentId,
    version,
    authorId: doctorId,
    contentCipher: encryptString(JSON.stringify(content)),
  });
  await appendAuditTx(tx, {
    actorType: "doctor",
    actorId: doctorId,
    action: "note.written",
    subjectType: "appointment",
    subjectId: appointmentId,
    metadata: { version },
  });
}

async function addPrescription(
  tx: Tx,
  row: { id: string; patientId: string },
  doctorId: string,
  items: PrescriptionItem[],
) {
  const last = await lastPrescription(tx, row.id);
  const version = (last?.version ?? 0) + 1;
  const withdrawn = items.length === 0;
  await tx.insert(prescription).values({
    appointmentId: row.id,
    version,
    doctorId,
    contentCipher: encryptString(JSON.stringify({ items })),
  });
  await notify(tx, {
    userId: row.patientId,
    kind: withdrawn ? "prescription_withdrawn" : "prescription_issued",
    appointmentId: row.id,
  });
  await appendAuditTx(tx, {
    actorType: "doctor",
    actorId: doctorId,
    action: withdrawn ? "prescription.withdrawn" : "prescription.issued",
    subjectType: "appointment",
    subjectId: row.id,
    metadata: { version },
  });
}

/** Ends a consultation: notes, any prescription, and the appointment completed. */
export async function finishConsultation(
  doctorId: string,
  appointmentId: string,
  input: {
    notes?: unknown;
    assessment?: unknown;
    followUp?: unknown;
    prescription?: unknown;
  },
  now: Date = new Date(),
): Promise<void> {
  const row = await paidAppointment(doctorId, appointmentId);
  if (row.status !== "confirmed") throw new AppError("not_confirmed", 409);
  if (row.submissionId && !row.reviewedAt) throw new AppError("report_not_reviewed", 409);
  if (now < callOpensAt(row.startsAt)) throw new AppError("too_early_for_notes", 409);
  const note = noteContent(input);
  const items = prescriptionItems(input.prescription);

  await db.transaction(async (tx) => {
    await holdPatient(tx, row.patientId);
    await holdApprovedDoctor(tx, doctorId);
    const changed = await tx
      .update(appointment)
      .set({
        status: "completed",
        completedAt: now,
        updatedAt: new Date(),
        // Finished while payment was off: it must not lock if payment comes back on.
        ...(row.paidAt ? {} : { paymentDue: false }),
      })
      .where(and(eq(appointment.id, row.id), eq(appointment.status, "confirmed")))
      .returning({ id: appointment.id });
    if (changed.length === 0) throw new AppError("not_confirmed", 409);
    await addNote(tx, row.id, doctorId, note);
    if (items.length > 0) await addPrescription(tx, row, doctorId, items);
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "appointment.completed",
      subjectType: "appointment",
      subjectId: row.id,
    });
  });
}

/**
 * What a correction holds: the patient, the doctor's standing, and the visit, so two
 * corrections take turns and the second one builds on the first.
 */
async function holdVisit(
  tx: Tx,
  row: { id: string; patientId: string },
  doctorId: string,
) {
  await holdPatient(tx, row.patientId);
  await holdApprovedDoctor(tx, doctorId);
  await tx
    .select({ id: appointment.id })
    .from(appointment)
    .where(eq(appointment.id, row.id))
    .for("update");
}

async function completedAppointment(doctorId: string, appointmentId: string) {
  const row = await doctorsAppointment(doctorId, appointmentId);
  if (row.status !== "completed") throw new AppError("not_completed", 409);
  return row;
}

export async function correctNote(
  doctorId: string,
  appointmentId: string,
  input: { notes?: unknown; assessment?: unknown; followUp?: unknown },
): Promise<void> {
  const row = await completedAppointment(doctorId, appointmentId);
  const note = noteContent(input);
  await db.transaction(async (tx) => {
    await holdVisit(tx, row, doctorId);
    await addNote(tx, row.id, doctorId, note);
  });
}

/** An empty list takes the last prescription back; it needs one with medicines to take back. */
export async function reissuePrescription(
  doctorId: string,
  appointmentId: string,
  input: unknown,
): Promise<void> {
  const row = await completedAppointment(doctorId, appointmentId);
  if (!Array.isArray(input)) throw new AppError("invalid_prescription");
  const items = prescriptionItems(input);
  await db.transaction(async (tx) => {
    // Two withdrawals at once cannot both find the medicines still there.
    await holdVisit(tx, row, doctorId);
    if (items.length === 0 && !(await lastPrescription(tx, row.id))?.items.length) {
      throw new AppError("invalid_prescription");
    }
    await addPrescription(tx, row, doctorId, items);
  });
}
