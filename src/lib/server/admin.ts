import { createHash } from "node:crypto";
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
import { decryptString, encryptString } from "@/lib/crypto";
import { clinicDayKey } from "@/lib/time";
import { normalizeMobile } from "@/packages/tenancy";
import { onClinicDay } from "./appointments";
import { appendAudit, appendAuditTx, type Tx } from "./audit";
import { isUuid } from "./doctors";
import { AppError } from "./errors";
import { LIST_LIMIT } from "./limits";
import { notify } from "./notifications";

/** Admins see accounts and documents, never clinical content. */

/** Doctors of one standing or all, searched by name, registration number, specialty or city. */
export async function listDoctorApplications(
  filter: { status?: VerificationStatus; q?: string } = {},
) {
  const { status } = filter;
  const needle = filter.q?.trim().toLowerCase() ?? "";
  const found = await db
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
  const rows = found
    .filter((row) =>
      [row.name, row.registrationNumber, row.specialty, row.city].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    )
    .slice(0, LIST_LIMIT);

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

  return rows.map((row) => {
    const own = documents.filter((document) => document.doctorId === row.id);
    return {
      ...row,
      documents: own,
      seen: seenState(
        row,
        own.map((d) => d.id),
      ),
    };
  });
}

/**
 * What a doctor's card showed the admin: a decision is only good for this state.
 * The profile has no update time, so it is the values an admin checks, and the documents.
 */
function seenState(
  doctor: {
    name: string;
    status: string;
    specialty: string;
    qualifications: string;
    registrationNumber: string;
  },
  documentIds: string[],
): string {
  const { name, status, specialty, qualifications, registrationNumber } = doctor;
  return createHash("sha256")
    .update(
      JSON.stringify([
        name,
        status,
        specialty,
        qualifications,
        registrationNumber,
        [...documentIds].sort(),
      ]),
    )
    .digest("hex");
}

/** What may follow what: the buttons of the doctors page, and nothing else. */
const NEXT_STANDING: Record<VerificationStatus, readonly VerificationStatus[]> = {
  pending: ["approved", "rejected"],
  approved: ["suspended"],
  suspended: ["approved"],
  rejected: ["approved"],
};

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

/** `seen` is the state the card was made from; a page that is out of date is refused. */
export async function decideDoctor(
  adminId: string,
  doctorId: string,
  decision: "approved" | "rejected" | "suspended",
  note?: string,
  seen?: string,
): Promise<void> {
  if (!isUuid(doctorId)) throw new AppError("not_found", 404);
  await db.transaction(async (tx) => {
    const [profile] = await tx
      .select()
      .from(doctorProfile)
      .where(eq(doctorProfile.userId, doctorId))
      .for("update");
    if (!profile) throw new AppError("not_found", 404);
    const [account] = await tx
      .select({ name: userAccount.fullName })
      .from(userAccount)
      .where(eq(userAccount.id, doctorId));
    const documents = await tx
      .select({ id: doctorDocument.id })
      .from(doctorDocument)
      .where(eq(doctorDocument.doctorId, doctorId));
    if (
      seen !== undefined &&
      seen !==
        seenState(
          { ...profile, name: account!.name },
          documents.map((d) => d.id),
        )
    ) {
      throw new AppError("doctor_changed", 409);
    }
    if (!NEXT_STANDING[profile.status].includes(decision)) {
      throw new AppError("invalid_decision", 409);
    }
    if (decision === "approved" && documents.length === 0) {
      throw new AppError("documents_required", 409);
    }

    await tx
      .update(doctorProfile)
      .set({ status: decision, decidedAt: new Date(), decidedBy: adminId })
      .where(eq(doctorProfile.userId, doctorId));
    await notify(tx, { userId: doctorId, kind: `doctor_${decision}` });
    // A doctor who may no longer consult cannot keep patients waiting.
    if (decision !== "approved") await cancelComing(tx, "doctor", doctorId);
    // Last, as in every transaction: the audit lock is held until the end.
    await appendAuditTx(tx, {
      actorType: "admin",
      actorId: adminId,
      action: `doctor.${decision}`,
      subjectType: "user_account",
      subjectId: doctorId,
      metadata: { from: profile.status, note: note?.trim().slice(0, 300) || null },
    });
  });
}

/** Cancels what this person has not started yet, and tells the other side of each. */
async function cancelComing(tx: Tx, side: "doctor" | "patient", id: string) {
  const coming = and(
    eq(side === "doctor" ? appointment.doctorId : appointment.patientId, id),
    eq(appointment.status, "confirmed"),
    gt(appointment.startsAt, new Date()),
  );
  if (side === "doctor") {
    // The same as `holdPatient`, for all of them. The doctor is held, so no visit is added.
    const patients = tx.select({ id: appointment.patientId }).from(appointment);
    await tx
      .select({ id: userAccount.id })
      .from(userAccount)
      .where(inArray(userAccount.id, patients.where(coming)))
      .orderBy(userAccount.id)
      .for("key share");
  }
  const cancelled = await tx
    .update(appointment)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(coming)
    .returning({
      id: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
    });
  for (const row of cancelled) {
    await notify(tx, {
      userId: side === "doctor" ? row.patientId : row.doctorId,
      kind: "appointment_cancelled",
      appointmentId: row.id,
    });
  }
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

/** Enough to tell two people apart on a call, and not enough to contact them. */
const masked = {
  email: (email: string | null) => email && email.replace(/^(.)[^@]*/u, "$1•••"),
  mobile: (mobile: string | null) => mobile && `•••${mobile.slice(-4)}`,
};

const SEARCH = "patient-search:";

/** A search for a patient names a person, so it goes into the address encrypted. */
export const sealSearch = (q: string) => encryptString(SEARCH + q.slice(0, 200));

/** The search in an address, or nothing when `sealSearch` did not write it. */
export function openSearch(sealed: unknown): string {
  if (typeof sealed !== "string") return "";
  try {
    const opened = decryptString(sealed);
    return opened.startsWith(SEARCH) ? opened.slice(SEARCH.length) : "";
  } catch {
    return "";
  }
}

/** Patients by part of a name, or by a whole e-mail address or mobile number. */
export async function listPatients(filter: { q?: string; active?: boolean } = {}) {
  const rows = await db
    .select({
      id: userAccount.id,
      name: userAccount.fullName,
      email: userAccount.email,
      mobile: userAccount.mobile,
      active: userAccount.active,
      createdAt: userAccount.createdAt,
    })
    .from(userAccount)
    .where(
      and(
        eq(userAccount.role, "patient"),
        filter.active === undefined ? undefined : eq(userAccount.active, filter.active),
      ),
    )
    .orderBy(desc(userAccount.createdAt));
  // Names are encrypted, so the database cannot search them. Opening every row takes
  // tens of milliseconds at ten thousand patients; past that, store a search index.
  const needle = filter.q?.trim().toLowerCase() ?? "";
  const mobile = normalizeMobile(needle);
  return rows
    .filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.email === needle ||
        (mobile !== null && row.mobile === mobile),
    )
    .slice(0, LIST_LIMIT)
    .map((row) => ({
      ...row,
      email: masked.email(row.email),
      mobile: masked.mobile(row.mobile),
    }));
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
    // Nobody could join these, and the doctor's time would stay taken.
    if (!active) await cancelComing(tx, "patient", patientId);
    // Last, as in every transaction: the audit lock is held until the end.
    await appendAuditTx(tx, {
      actorType: "admin",
      actorId: adminId,
      action: active ? "account.reactivated" : "account.deactivated",
      subjectType: "user_account",
      subjectId: patientId,
    });
  });
}

export async function activityCounts(now: Date = new Date()) {
  const accounts = await db
    .select({ role: userAccount.role, total: count() })
    .from(userAccount)
    .groupBy(userAccount.role);
  const deactivatedPatients = await db.$count(
    userAccount,
    and(eq(userAccount.role, "patient"), eq(userAccount.active, false)),
  );
  // Every status, as the list it links to shows them.
  const today = await db.$count(appointment, onClinicDay(clinicDayKey(now)));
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
    deactivatedPatients,
    today,
    approvedDoctors: of(doctors, "status", "approved"),
    pendingDoctors: of(doctors, "status", "pending"),
    confirmed: of(appointments, "status", "confirmed"),
    completed: of(appointments, "status", "completed"),
    cancelled: of(appointments, "status", "cancelled"),
    missed: of(appointments, "status", "missed"),
  };
}
