import {
  and,
  asc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  lte,
  ne,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  availabilitySlot,
  doctorDocument,
  doctorProfile,
  userAccount,
  type Gender,
} from "@/db/schema";
import { encryptString, isSealed } from "@/lib/crypto";
import { PAY_WITHIN_MS, paymentsOn } from "@/packages/payments";
import { required } from "./accounts";
import { appendAuditTx, type Tx } from "./audit";
import { AppError, uniqueViolation } from "./errors";

export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_DOCUMENTS = 6;

export interface DoctorCard {
  id: string;
  name: string;
  specialty: string;
  city: string;
  gender: Gender;
  qualifications: string;
  registrationNumber: string;
  languages: string;
  yearsExperience: number;
  nextSlot: Date | null;
}

export interface OpenSlot {
  id: string;
  startsAt: Date;
  durationMinutes: number;
}

/**
 * A visit whose fee was not paid in time. It stands, and can still be paid, but its time
 * is open to other patients: the first who books it takes it (`appointments.ts`).
 */
export const paymentLapsed = (now: Date): SQL =>
  paymentsOn()
    ? and(
        eq(appointment.status, "confirmed"),
        eq(appointment.paymentDue, true),
        isNull(appointment.paidAt),
        lte(appointment.createdAt, new Date(now.getTime() - PAY_WITHIN_MS)),
      )!
    : sql`false`;

const bookedUnless = (excused: SQL) => sql`exists (
  select 1 from ${appointment}
  where ${appointment.doctorId} = ${availabilitySlot.doctorId}
    and ${appointment.startsAt} = ${availabilitySlot.startsAt}
    and ${appointment.status} in ('confirmed', 'completed')
    and not (${excused})
)`;

/** For the doctor: an appointment is in this time, paid or not. */
const booked = bookedUnless(sql`false`);

/** For patients: they can have this time. One who still has a visit in it cannot. */
const open = (now: Date, viewerId?: string) =>
  not(
    bookedUnless(
      viewerId
        ? and(paymentLapsed(now), ne(appointment.patientId, viewerId))!
        : paymentLapsed(now),
    ),
  );

async function directory(filters: SQL[], now: Date): Promise<DoctorCard[]> {
  const rows = await db
    .select({
      id: userAccount.id,
      name: userAccount.fullName,
      specialty: doctorProfile.specialty,
      city: doctorProfile.city,
      gender: doctorProfile.gender,
      qualifications: doctorProfile.qualifications,
      registrationNumber: doctorProfile.registrationNumber,
      languages: doctorProfile.languages,
      yearsExperience: doctorProfile.yearsExperience,
    })
    .from(userAccount)
    .innerJoin(doctorProfile, eq(doctorProfile.userId, userAccount.id))
    .where(
      and(eq(doctorProfile.status, "approved"), eq(userAccount.active, true), ...filters),
    )
    .orderBy(asc(userAccount.fullName))
    .limit(100);
  if (rows.length === 0) return [];

  const slots = await db
    .select({ doctorId: availabilitySlot.doctorId, startsAt: availabilitySlot.startsAt })
    .from(availabilitySlot)
    .where(
      and(
        inArray(
          availabilitySlot.doctorId,
          rows.map((row) => row.id),
        ),
        gt(availabilitySlot.startsAt, now),
        open(now),
      ),
    )
    .orderBy(asc(availabilitySlot.startsAt));
  const next = new Map<string, Date>();
  for (const slot of slots)
    if (!next.has(slot.doctorId)) next.set(slot.doctorId, slot.startsAt);

  return rows.map((row) => ({ ...row, nextSlot: next.get(row.id) ?? null }));
}

const contains = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

export function listDoctors(
  search: { q?: string; specialty?: string; city?: string; gender?: string } = {},
  now: Date = new Date(),
): Promise<DoctorCard[]> {
  const filters: SQL[] = [];
  const q = search.q?.trim().slice(0, 80);
  if (q) {
    filters.push(
      or(
        ilike(userAccount.fullName, contains(q)),
        ilike(doctorProfile.specialty, contains(q)),
      )!,
    );
  }
  if (search.specialty) filters.push(eq(doctorProfile.specialty, search.specialty));
  if (search.city) filters.push(eq(doctorProfile.city, search.city));
  if (search.gender === "female" || search.gender === "male") {
    filters.push(eq(doctorProfile.gender, search.gender));
  }
  return directory(filters, now);
}

export async function getDoctor(
  id: string,
  now: Date = new Date(),
): Promise<DoctorCard | null> {
  if (!isUuid(id)) return null;
  const [card] = await directory([eq(userAccount.id, id)], now);
  return card ?? null;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** The times `viewerId`, or anybody, can book. */
export function freeSlots(
  doctorId: string,
  now: Date = new Date(),
  viewerId?: string,
): Promise<OpenSlot[]> {
  return db
    .select({
      id: availabilitySlot.id,
      startsAt: availabilitySlot.startsAt,
      durationMinutes: availabilitySlot.durationMinutes,
    })
    .from(availabilitySlot)
    .where(
      and(
        eq(availabilitySlot.doctorId, doctorId),
        gt(availabilitySlot.startsAt, now),
        open(now, viewerId),
      ),
    )
    .orderBy(asc(availabilitySlot.startsAt))
    .limit(200);
}

/** The doctor's own upcoming times, booked ones included. */
export function ownSlots(doctorId: string, now: Date = new Date()) {
  return db
    .select({
      id: availabilitySlot.id,
      startsAt: availabilitySlot.startsAt,
      durationMinutes: availabilitySlot.durationMinutes,
      booked: sql<boolean>`${booked}`,
    })
    .from(availabilitySlot)
    .where(
      and(eq(availabilitySlot.doctorId, doctorId), gt(availabilitySlot.startsAt, now)),
    )
    .orderBy(asc(availabilitySlot.startsAt))
    .limit(300);
}

export async function assertApprovedDoctor(
  tx: Tx | typeof db,
  doctorId: string,
): Promise<void> {
  if (!(await isApprovedDoctor(tx, doctorId))) {
    throw new AppError("doctor_not_approved", 403);
  }
}

/**
 * The doctor's standing, held against a decision until the transaction ends. Locks
 * are taken one table at a time, the profile first, as a decision and a profile save do.
 */
export async function holdApprovedDoctor(tx: Tx, doctorId: string): Promise<void> {
  const [profile] = await tx
    .select({ status: doctorProfile.status })
    .from(doctorProfile)
    .where(eq(doctorProfile.userId, doctorId))
    .for("share");
  const [account] = await tx
    .select({ active: userAccount.active })
    .from(userAccount)
    .where(eq(userAccount.id, doctorId))
    .for("share");
  if (profile?.status !== "approved" || !account?.active) {
    throw new AppError("doctor_not_approved", 403);
  }
}

export async function isApprovedDoctor(
  tx: Tx | typeof db,
  doctorId: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ status: doctorProfile.status, active: userAccount.active })
    .from(doctorProfile)
    .innerJoin(userAccount, eq(userAccount.id, doctorProfile.userId))
    .where(eq(doctorProfile.userId, doctorId))
    .limit(1);
  return row !== undefined && row.active && row.status === "approved";
}

export async function addSlots(
  doctorId: string,
  input: { startsAt: Date; durationMinutes: number; count?: number },
  now: Date = new Date(),
): Promise<OpenSlot[]> {
  const duration = Math.trunc(input.durationMinutes);
  const count = Math.trunc(input.count ?? 1);
  if (Number.isNaN(input.startsAt.getTime())) throw new AppError("invalid_time");
  if (!(duration >= 10 && duration <= 120)) throw new AppError("invalid_duration");
  if (!(count >= 1 && count <= 16)) throw new AppError("invalid_count");
  if (input.startsAt <= now) throw new AppError("slot_in_past");

  return db.transaction(async (tx) => {
    await assertApprovedDoctor(tx, doctorId);
    // Serialise one doctor's edits so two requests cannot both pass the overlap check.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${doctorId}))`);
    const made: OpenSlot[] = [];
    for (let i = 0; i < count; i += 1) {
      const startsAt = new Date(input.startsAt.getTime() + i * duration * 60_000);
      const endsAt = new Date(startsAt.getTime() + duration * 60_000);
      const clash = await tx
        .select({ id: availabilitySlot.id })
        .from(availabilitySlot)
        .where(
          and(
            eq(availabilitySlot.doctorId, doctorId),
            sql`${availabilitySlot.startsAt} < ${endsAt.toISOString()}::timestamptz`,
            sql`${availabilitySlot.startsAt} + ${availabilitySlot.durationMinutes} * interval '1 minute' > ${startsAt.toISOString()}::timestamptz`,
          ),
        )
        .limit(1);
      if (clash.length > 0) throw new AppError("slot_overlap", 409);
      const [row] = await tx
        .insert(availabilitySlot)
        .values({ doctorId, startsAt, durationMinutes: duration })
        .returning({
          id: availabilitySlot.id,
          startsAt: availabilitySlot.startsAt,
          durationMinutes: availabilitySlot.durationMinutes,
        });
      made.push(row!);
    }
    return made;
  });
}

export async function removeSlot(doctorId: string, slotId: string): Promise<void> {
  if (!isUuid(slotId)) throw new AppError("not_found", 404);
  const owned = and(
    eq(availabilitySlot.id, slotId),
    eq(availabilitySlot.doctorId, doctorId),
  );
  await db.transaction(async (tx) => {
    // Held first and asked second: a booking of this time that was waited for here shows
    // only in a statement that starts after it.
    const [slot] = await tx
      .select({ id: availabilitySlot.id })
      .from(availabilitySlot)
      .where(owned)
      .for("update");
    if (!slot) throw new AppError("not_found", 404);
    const removed = await tx
      .delete(availabilitySlot)
      .where(and(owned, not(booked)))
      .returning({ id: availabilitySlot.id });
    if (removed.length === 0) throw new AppError("slot_booked", 409);
  });
}

/** The content decides the type; the name and declared type are not trusted. */
function sniff(bytes: Buffer): string | null {
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])))
    return "image/png";
  return null;
}

export async function addDoctorDocument(
  doctorId: string,
  input: { filename: string; contentType: string; data: string },
): Promise<void> {
  const bytes = Buffer.from(input.data ?? "", "base64");
  const contentType = sniff(bytes);
  if (!contentType) throw new AppError("invalid_document");
  if (bytes.length > MAX_DOCUMENT_BYTES) throw new AppError("document_too_large", 413);
  const filename = (input.filename ?? "")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .slice(0, 120);

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: doctorDocument.id })
      .from(doctorDocument)
      .where(eq(doctorDocument.doctorId, doctorId));
    if (existing.length >= MAX_DOCUMENTS) throw new AppError("too_many_documents");
    const [row] = await tx
      .insert(doctorDocument)
      .values({
        doctorId,
        filename: filename || "document",
        contentType,
        sizeBytes: bytes.length,
        contentCipher: encryptString(bytes.toString("base64")),
      })
      .returning({ id: doctorDocument.id });
    // A new document answers a rejection, so it goes back to the administrator.
    const resubmitted = await tx
      .update(doctorProfile)
      .set({ status: "pending" })
      .where(
        and(eq(doctorProfile.userId, doctorId), eq(doctorProfile.status, "rejected")),
      )
      .returning({ userId: doctorProfile.userId });
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "doctor.document_added",
      subjectType: "doctor_document",
      subjectId: row!.id,
      metadata: resubmitted.length > 0 ? { from: "rejected", to: "pending" } : {},
    });
  });
}

export async function getOwnDoctorProfile(doctorId: string) {
  const [profile] = await db
    .select()
    .from(doctorProfile)
    .where(eq(doctorProfile.userId, doctorId));
  if (!profile) throw new AppError("not_found", 404);
  const documents = await db
    .select({
      id: doctorDocument.id,
      filename: doctorDocument.filename,
      sizeBytes: doctorDocument.sizeBytes,
      uploadedAt: doctorDocument.uploadedAt,
    })
    .from(doctorDocument)
    .where(eq(doctorDocument.doctorId, doctorId))
    .orderBy(asc(doctorDocument.uploadedAt));
  return { ...profile, documents };
}

export interface DoctorProfileChanges {
  /** The doctor's name, in the account. */
  fullName?: string;
  registrationNumber?: string;
  specialty?: string;
  city?: string;
  qualifications?: string;
  languages?: string;
  yearsExperience?: number;
  gender?: Gender;
}

/** What an admin checked cannot be changed after approval. */
const VERIFIED_FIELDS = ["specialty", "qualifications", "registrationNumber"] as const;

export async function updateDoctorProfile(
  doctorId: string,
  changes: DoctorProfileChanges,
): Promise<void> {
  const values: Omit<DoctorProfileChanges, "fullName"> & { status?: "pending" } = {};
  for (const key of ["specialty", "city", "qualifications", "languages"] as const) {
    const value = changes[key]?.trim();
    if (value === undefined) continue;
    if (!value || value.length > 200) throw new AppError(`invalid_${key}`);
    values[key] = value;
  }
  if (changes.registrationNumber !== undefined) {
    values.registrationNumber = required(
      changes.registrationNumber,
      "invalid_registration_number",
      60,
    );
  }
  let fullName: string | undefined;
  if (changes.fullName !== undefined) {
    fullName = required(changes.fullName, "invalid_name", 120);
    if (isSealed(fullName)) throw new AppError("invalid_name");
  }
  if (changes.yearsExperience !== undefined) {
    const years = Math.trunc(Number(changes.yearsExperience));
    if (!(years >= 0 && years <= 70)) throw new AppError("invalid_experience");
    values.yearsExperience = years;
  }
  if (changes.gender !== undefined) values.gender = changes.gender;

  try {
    await db.transaction(async (tx) => {
      // Locked, so an admin cannot decide between this read and the write.
      const [current] = await tx
        .select()
        .from(doctorProfile)
        .where(eq(doctorProfile.userId, doctorId))
        .for("update");
      if (!current) throw new AppError("not_found", 404);
      const [account] = await tx
        .select({ fullName: userAccount.fullName })
        .from(userAccount)
        .where(eq(userAccount.id, doctorId));
      const locked = current.status === "approved" || current.status === "suspended";
      if (
        locked &&
        (VERIFIED_FIELDS.some(
          (k) => values[k] !== undefined && values[k] !== current[k],
        ) ||
          (fullName !== undefined && fullName !== account?.fullName))
      ) {
        throw new AppError("verified_field_locked", 409);
      }
      if (current.status === "rejected") values.status = "pending";

      if (Object.keys(values).length > 0) {
        await tx
          .update(doctorProfile)
          .set(values)
          .where(eq(doctorProfile.userId, doctorId));
      }
      if (fullName !== undefined) {
        await tx
          .update(userAccount)
          .set({ fullName })
          .where(eq(userAccount.id, doctorId));
      }
      await appendAuditTx(tx, {
        actorType: "doctor",
        actorId: doctorId,
        action: "doctor.profile_updated",
        subjectType: "user_account",
        subjectId: doctorId,
        metadata: {
          fields: [...Object.keys(values), ...(fullName ? ["fullName"] : [])].sort(),
        },
      });
    });
  } catch (error) {
    if (uniqueViolation(error) === "doctor_profile_registration_number_key") {
      throw new AppError("duplicate_registration_number", 409);
    }
    throw error;
  }
}
