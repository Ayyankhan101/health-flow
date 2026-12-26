import { and, asc, count, desc, eq, gt, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  doctorDocument,
  doctorProfile,
  userAccount,
  type VerificationStatus,
} from "@/db/schema";
import { decryptString } from "@/lib/crypto";
import { appendAudit, appendAuditTx } from "./audit";
import { isUuid } from "./doctors";
import { AppError } from "./errors";
import { notify } from "./notifications";

/** Admins see accounts and documents, never clinical content. */

export async function listDoctorApplications(status?: VerificationStatus) {
  const rows = await db
    .select({
      id: userAccount.id,
      name: userAccount.fullName,
      email: userAccount.email,
      mobile: userAccount.mobile,
      specialty: doctorProfile.specialty,
      city: doctorProfile.city,
      qualifications: doctorProfile.qualifications,
      registrationNumber: doctorProfile.registrationNumber,
      languages: doctorProfile.languages,
      yearsExperience: doctorProfile.yearsExperience,
      status: doctorProfile.status,
      createdAt: userAccount.createdAt,
    })
    .from(doctorProfile)
    .innerJoin(userAccount, eq(userAccount.id, doctorProfile.userId))
    .where(status ? eq(doctorProfile.status, status) : undefined)
    .orderBy(desc(userAccount.createdAt));

  const documents = rows.length
    ? await db
        .select({
          id: doctorDocument.id,
          doctorId: doctorDocument.doctorId,
          filename: doctorDocument.filename,
        })
        .from(doctorDocument)
        .where(
          inArray(
            doctorDocument.doctorId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(asc(doctorDocument.uploadedAt))
    : [];

  return rows.map((row) => ({
    ...row,
    documents: documents.filter((document) => document.doctorId === row.id),
  }));
}

export async function readDoctorDocument(adminId: string, documentId: string) {
  if (!isUuid(documentId)) throw new AppError("not_found", 404);
  const [row] = await db
    .select()
    .from(doctorDocument)
    .where(eq(doctorDocument.id, documentId));
  if (!row) throw new AppError("not_found", 404);
  await appendAudit({
    actorType: "admin",
    actorId: adminId,
    action: "doctor.document_viewed",
    subjectType: "doctor_document",
    subjectId: row.id,
  });
  return {
    filename: row.filename,
    contentType: row.contentType,
    bytes: Buffer.from(decryptString(row.contentCipher), "base64"),
  };
}

export async function decideDoctor(
  adminId: string,
  doctorId: string,
  decision: "approved" | "rejected" | "suspended",
  note?: string,
): Promise<void> {
  if (!isUuid(doctorId)) throw new AppError("not_found", 404);
  await db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ status: doctorProfile.status })
      .from(doctorProfile)
      .where(eq(doctorProfile.userId, doctorId))
      .for("update");
    if (!profile) throw new AppError("not_found", 404);
    if (decision === "approved") {
      const documents = await tx
        .select({ id: doctorDocument.id })
        .from(doctorDocument)
        .where(eq(doctorDocument.doctorId, doctorId))
        .limit(1);
      if (documents.length === 0) throw new AppError("documents_required", 409);
    }

    await tx
      .update(doctorProfile)
      .set({ status: decision, decidedAt: new Date(), decidedBy: adminId })
      .where(eq(doctorProfile.userId, doctorId));
    await appendAuditTx(tx, {
      actorType: "admin",
      actorId: adminId,
      action: `doctor.${decision}`,
      subjectType: "user_account",
      subjectId: doctorId,
      metadata: { from: profile.status, note: note?.trim().slice(0, 300) || null },
    });
    await notify(tx, { userId: doctorId, kind: `doctor_${decision}` });

    // A doctor who may no longer consult cannot keep patients waiting.
    if (decision === "approved") return;
    const cancelled = await tx
      .update(appointment)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(
        and(
          eq(appointment.doctorId, doctorId),
          eq(appointment.status, "confirmed"),
          gt(appointment.startsAt, new Date()),
        ),
      )
      .returning({ id: appointment.id, patientId: appointment.patientId });
    for (const row of cancelled) {
      await notify(tx, {
        userId: row.patientId,
        kind: "appointment_cancelled",
        appointmentId: row.id,
      });
    }
  });
}

/** Why the doctor's account is rejected or suspended, as the administrator wrote it. */
export async function verificationReason(doctorId: string): Promise<string | null> {
  const [profile] = await db
    .select({ status: doctorProfile.status })
    .from(doctorProfile)
    .where(eq(doctorProfile.userId, doctorId));
  if (profile?.status !== "rejected" && profile?.status !== "suspended") return null;
  const [event] = await db
    .select({ metadata: auditEvent.metadata })
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.subjectType, "user_account"),
        eq(auditEvent.subjectId, doctorId),
        eq(auditEvent.action, `doctor.${profile.status}`),
      ),
    )
    .orderBy(desc(auditEvent.seq))
    .limit(1);
  const note = event?.metadata.note;
  return typeof note === "string" ? note : null;
}

export function listPatients() {
  return db
    .select({
      id: userAccount.id,
      name: userAccount.fullName,
      email: userAccount.email,
      mobile: userAccount.mobile,
      active: userAccount.active,
      createdAt: userAccount.createdAt,
    })
    .from(userAccount)
    .where(eq(userAccount.role, "patient"))
    .orderBy(desc(userAccount.createdAt))
    .limit(500);
}

export async function setPatientActive(
  adminId: string,
  patientId: string,
  active: boolean,
): Promise<void> {
  if (!isUuid(patientId)) throw new AppError("not_found", 404);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(userAccount)
      .set({ active })
      .where(and(eq(userAccount.id, patientId), eq(userAccount.role, "patient")))
      .returning({ id: userAccount.id });
    if (updated.length === 0) throw new AppError("not_found", 404);
    await appendAuditTx(tx, {
      actorType: "admin",
      actorId: adminId,
      action: active ? "account.reactivated" : "account.deactivated",
      subjectType: "user_account",
      subjectId: patientId,
    });
  });
}

export async function activityCounts() {
  const accounts = await db
    .select({ role: userAccount.role, total: count() })
    .from(userAccount)
    .groupBy(userAccount.role);
  const doctors = await db
    .select({ status: doctorProfile.status, total: count() })
    .from(doctorProfile)
    .groupBy(doctorProfile.status);
  const appointments = await db
    .select({ status: appointment.status, total: count() })
    .from(appointment)
    .groupBy(appointment.status);
  const of = <K extends string>(rows: { total: number }[], key: K, value: string) =>
    (rows as (Record<K, string> & { total: number })[]).find((row) => row[key] === value)
      ?.total ?? 0;

  return {
    patients: of(accounts, "role", "patient"),
    approvedDoctors: of(doctors, "status", "approved"),
    pendingDoctors: of(doctors, "status", "pending"),
    confirmed: of(appointments, "status", "confirmed"),
    completed: of(appointments, "status", "completed"),
    cancelled: of(appointments, "status", "cancelled"),
    missed: of(appointments, "status", "missed"),
  };
}
