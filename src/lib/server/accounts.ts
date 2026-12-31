import { and, eq, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  doctorProfile,
  userAccount,
  userSession,
  type Gender,
  type Role,
  type StoredLocale,
  type VerificationStatus,
} from "@/db/schema";
import { contactIndex, encryptString, isSealed } from "@/lib/crypto";
import {
  createToken,
  hashPassword,
  hashToken,
  isExpired,
  isStrongEnoughPassword,
  normalizeEmail,
  normalizeMobile,
  sessionExpiry,
  verifyPassword,
} from "@/packages/tenancy";
import { appendAudit, appendAuditTx, type Tx } from "./audit";
import { AppError, uniqueViolation } from "./errors";
import { clearRate, takeRate } from "./rate-limit";
import { verificationOn } from "./verification";

/**
 * The order of locks, wherever two of them are taken: the patient's account, the report,
 * the consent, the doctor, the patient's time, the visit. An admin's decision takes the
 * doctor first, because it learns only then whose visits it cancels. A booking that takes
 * another patient's unpaid time holds that account too, after the doctor and with one such
 * booking at a time for each doctor. Everything that writes for a patient takes the
 * account first, since the rows it adds point at it: a removal holds the account while it
 * waits for the rest, and the two would block each other.
 */
export async function holdPatient(tx: Tx, patientId: string): Promise<void> {
  const [account] = await tx
    .select({ id: userAccount.id })
    .from(userAccount)
    .where(eq(userAccount.id, patientId))
    .for("key share");
  if (!account) throw new AppError("not_found", 404);
}

/** For what a patient does: refused when an admin has just closed the account. */
export async function holdActivePatient(tx: Tx, patientId: string): Promise<void> {
  const [account] = await tx
    .select({ active: userAccount.active })
    .from(userAccount)
    .where(eq(userAccount.id, patientId))
    .for("share");
  if (!account?.active) throw new AppError("account_disabled", 403);
}

/**
 * A signed-in patient types their password again before their record opens. Everything
 * that asks for it counts the wrong ones together.
 */
export async function assertOwnPassword(
  patientId: string,
  password: string,
): Promise<void> {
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
}

export interface SessionUser {
  id: string;
  role: Role;
  fullName: string;
  email: string | null;
  mobile: string | null;
  locale: StoredLocale;
  /** Doctors only. */
  verification: VerificationStatus | null;
  /** The person has entered the code sent to their e-mail or mobile, or codes are off. */
  verified: boolean;
}

export interface NewAccount {
  fullName: string;
  email?: string;
  mobile?: string;
  password: string;
  locale: StoredLocale;
}

export interface NewDoctor extends NewAccount {
  specialty: string;
  city: string;
  qualifications: string;
  registrationNumber: string;
  languages: string;
  yearsExperience: number;
  gender: Gender;
}

export function required(value: string | undefined, code: string, max = 200): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || trimmed.length > max) throw new AppError(code);
  return trimmed;
}

/** A name and at least one way to reach the person, in their stored form. */
export function contactValues(input: {
  fullName: string;
  email?: string;
  mobile?: string;
}) {
  const fullName = required(input.fullName, "invalid_name", 120);
  if (isSealed(fullName)) throw new AppError("invalid_name");
  const email = input.email?.trim() ? normalizeEmail(input.email) : null;
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new AppError("invalid_email");
  }
  let mobile: string | null = null;
  if (input.mobile?.trim()) {
    mobile = normalizeMobile(input.mobile);
    if (!mobile) throw new AppError("invalid_mobile");
  }
  if (!email && !mobile) throw new AppError("contact_required");
  return { fullName, email, mobile };
}

type Contact = ReturnType<typeof contactValues>;

/** The columns that hold a person's name and contacts, as they are stored. */
export function storedContact(role: Role, contact: Contact) {
  const { fullName, email, mobile } = contact;
  return {
    // Patients search doctors by name, so only a patient's is sealed.
    fullName: role === "patient" ? encryptString(fullName) : fullName,
    email,
    mobile,
    emailIndex: email && contactIndex(email),
    mobileIndex: mobile && contactIndex(mobile),
  };
}

/** The account with this e-mail or mobile, including a row not sealed yet. */
function holds({ email, mobile }: { email?: string | null; mobile?: string | null }) {
  return or(
    email ? eq(userAccount.emailIndex, contactIndex(email)) : undefined,
    email ? sql`${userAccount.email} = ${email}` : undefined,
    mobile ? eq(userAccount.mobileIndex, contactIndex(mobile)) : undefined,
    mobile ? sql`${userAccount.mobile} = ${mobile}` : undefined,
  );
}

/** The unique indexes settle a race; this also sees rows that are not sealed yet. */
export async function assertContactFree(
  tx: Tx,
  contact: Contact,
  exceptId?: string,
): Promise<void> {
  const [taken] = await tx
    .select({ id: userAccount.id })
    .from(userAccount)
    .where(and(holds(contact), exceptId ? ne(userAccount.id, exceptId) : undefined))
    .limit(1);
  if (taken) throw new AppError("duplicate_account", 409);
}

function accountValues(input: NewAccount) {
  const contact = contactValues(input);
  if (!isStrongEnoughPassword(input.password) || input.password.length > 200) {
    throw new AppError("weak_password");
  }
  return { ...contact, locale: input.locale };
}

async function insertAccount(
  tx: Tx,
  role: Role,
  values: ReturnType<typeof accountValues>,
  passwordHash: string,
): Promise<string> {
  await assertContactFree(tx, values);
  const [row] = await tx
    .insert(userAccount)
    .values({
      ...storedContact(role, values),
      locale: values.locale,
      role,
      passwordHash,
      // Patients prove their contact; doctors are verified by an admin instead.
      verifiedAt: role === "patient" ? null : new Date(),
    })
    .returning({ id: userAccount.id });
  const userId = row!.id;
  await appendAuditTx(tx, {
    actorType: role,
    actorId: userId,
    action: "account.created",
    subjectType: "user_account",
    subjectId: userId,
  });
  return userId;
}

/** Turns the database's duplicate errors into codes the form can explain. */
async function refusingDuplicates<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const constraint = uniqueViolation(error);
    if (constraint === "doctor_profile_registration_number_key") {
      throw new AppError("duplicate_registration_number", 409);
    }
    if (constraint) throw new AppError("duplicate_account", 409);
    throw error;
  }
}

async function createAccount(role: "patient" | "admin", input: NewAccount) {
  const values = accountValues(input);
  const passwordHash = await hashPassword(input.password);
  const userId = await refusingDuplicates(() =>
    db.transaction((tx) => insertAccount(tx, role, values, passwordHash)),
  );
  return { userId };
}

export function registerPatient(input: NewAccount) {
  return createAccount("patient", input);
}

/** Server-side only (scripts/create-admin.ts); there is no route that calls this. */
export function createAdmin(input: {
  fullName: string;
  email: string;
  password: string;
}) {
  return createAccount("admin", { ...input, locale: "en" });
}

export async function registerDoctor(input: NewDoctor) {
  const values = accountValues(input);
  const years = Math.trunc(Number(input.yearsExperience));
  if (!Number.isFinite(years) || years < 0 || years > 70) {
    throw new AppError("invalid_experience");
  }
  const profile = {
    specialty: required(input.specialty, "invalid_specialty", 80),
    city: required(input.city, "invalid_city", 80),
    qualifications: required(input.qualifications, "invalid_qualifications"),
    registrationNumber: required(
      input.registrationNumber,
      "invalid_registration_number",
      60,
    ),
    languages: required(input.languages, "invalid_languages"),
    yearsExperience: years,
    gender: input.gender,
  };
  const passwordHash = await hashPassword(input.password);
  const userId = await refusingDuplicates(() =>
    db.transaction(async (tx) => {
      const id = await insertAccount(tx, "doctor", values, passwordHash);
      await tx.insert(doctorProfile).values({ ...profile, userId: id });
      return id;
    }),
  );
  return { userId };
}

const sessionUserColumns = {
  id: userAccount.id,
  role: userAccount.role,
  fullName: userAccount.fullName,
  email: userAccount.email,
  mobile: userAccount.mobile,
  locale: userAccount.locale,
  verification: doctorProfile.status,
  verifiedAt: userAccount.verifiedAt,
};

const isVerified = (verifiedAt: Date | null) => verifiedAt !== null || !verificationOn();

function findByIdentifier(identifier: string) {
  const byEmail = identifier.includes("@");
  const value = byEmail ? normalizeEmail(identifier) : normalizeMobile(identifier);
  if (!value) return Promise.resolve([]);
  return db
    .select({
      ...sessionUserColumns,
      passwordHash: userAccount.passwordHash,
      active: userAccount.active,
    })
    .from(userAccount)
    .leftJoin(doctorProfile, eq(doctorProfile.userId, userAccount.id))
    .where(holds(byEmail ? { email: value } : { mobile: value }))
    .limit(1);
}

/** Compared against when there is no account, so the answer takes as long either way. */
let decoyHash: Promise<string> | null = null;

export async function login(
  input: { identifier: string; password: string; ipHash?: string },
  now: Date = new Date(),
): Promise<{ token: string; user: SessionUser }> {
  const [found] = await findByIdentifier(input.identifier);
  decoyHash ??= hashPassword(createToken());
  const matches = await verifyPassword(
    input.password,
    found?.passwordHash ?? (await decoyHash),
  );

  if (!found || !matches) {
    await appendAudit({
      actorType: "system",
      actorId: null,
      action: "auth.login_failed",
      subjectType: found ? "user_account" : null,
      subjectId: found?.id ?? null,
      metadata: { ipHash: input.ipHash ?? null },
    });
    throw new AppError("invalid_credentials", 401);
  }
  if (!found.active) throw new AppError("account_disabled", 403);

  const token = createToken();
  await db.insert(userSession).values({
    userId: found.id,
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt: sessionExpiry(now, now),
  });
  await appendAudit({
    actorType: found.role,
    actorId: found.id,
    action: "auth.login",
    subjectType: "user_account",
    subjectId: found.id,
    metadata: { ipHash: input.ipHash ?? null },
  });

  const { passwordHash: _hash, active: _active, verifiedAt, ...user } = found;
  return { token, user: { ...user, verified: isVerified(verifiedAt) } };
}

/** The signed-in person behind a token, sliding the idle timeout forward. */
export async function sessionUser(
  token: string,
  now: Date = new Date(),
): Promise<SessionUser | null> {
  const [row] = await db
    .select({
      ...sessionUserColumns,
      active: userAccount.active,
      sessionId: userSession.id,
      signedInAt: userSession.createdAt,
      expiresAt: userSession.expiresAt,
      revokedAt: userSession.revokedAt,
    })
    .from(userSession)
    .innerJoin(userAccount, eq(userAccount.id, userSession.userId))
    .leftJoin(doctorProfile, eq(doctorProfile.userId, userAccount.id))
    .where(eq(userSession.tokenHash, hashToken(token)))
    .limit(1);

  if (!row || row.revokedAt || !row.active || isExpired(row.expiresAt, now)) return null;

  const {
    active: _active,
    sessionId,
    signedInAt,
    expiresAt,
    revokedAt: _revoked,
    verifiedAt,
    ...user
  } = row;
  const next = sessionExpiry(now, signedInAt);
  // One write a minute at most: every request reads this.
  if (next.getTime() - expiresAt.getTime() > 60_000) {
    await db
      .update(userSession)
      .set({ expiresAt: next })
      .where(eq(userSession.id, sessionId));
  }
  return { ...user, verified: isVerified(verifiedAt) };
}

export async function logout(token: string): Promise<void> {
  await db
    .update(userSession)
    .set({ revokedAt: new Date() })
    .where(eq(userSession.tokenHash, hashToken(token)));
}

export async function setAccountLocale(
  userId: string,
  locale: StoredLocale,
): Promise<void> {
  await db.update(userAccount).set({ locale }).where(eq(userAccount.id, userId));
}
