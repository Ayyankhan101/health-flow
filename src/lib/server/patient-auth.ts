import { cookies } from "next/headers";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { patientAccount, patientSession, verificationCode } from "@/db/schema";
import {
  createToken,
  hashToken,
  hashPassword,
  isExpired,
  isStrongEnoughPassword,
  normalizeEmail,
  sessionExpiry,
  verifyPassword,
} from "@/packages/tenancy";
import { createNotifier } from "@/packages/notify";
import { appendAudit } from "./audit";
import { isRotationDue, sessionCookieSecure } from "./auth";

/**
 * Patients sign in on their own cookie (ADR-0008), deliberately separate from
 * the doctor's `hf_session`: a patient browser and a doctor browser must never
 * share an authentication state, and a clinic worker's machine must not become
 * a patient session by visiting /patient.
 */
export const PATIENT_SESSION_COOKIE = "hf_patient_session";

export const VERIFICATION_TTL_MS = 10 * 60 * 1000;
export const MAX_VERIFICATION_ATTEMPTS = 5;

/**
 * Errors are stable codes, not English sentences: patient screens are
 * four-locale (en/ur/roman_ur/ps), so the client maps each code to localized
 * copy and the server never leaks an untranslatable string into the UI.
 */
export type PatientAuthError =
  | "name_required"
  | "weak_password"
  | "email_taken"
  | "invalid_credentials"
  | "not_verified"
  | "invalid_code";

export type PatientAuthResult<T> =
  ({ ok: true } & T) | { ok: false; error: PatientAuthError };

export function patientSessionCookieName(
  env: { NODE_ENV?: string; COOKIE_SECURE?: string } = process.env,
): string {
  // The __Host- prefix is only legal on a Secure cookie, so it moves with the
  // same flag the doctor cookie uses.
  return sessionCookieSecure(env)
    ? `__Host-${PATIENT_SESSION_COOKIE}`
    : PATIENT_SESSION_COOKIE;
}

export interface CurrentPatient {
  id: string;
  email: string;
  displayName: string;
}

function cookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: sessionCookieSecure(),
    path: "/",
    expires: expiresAt,
  };
}

// ---------------------------------------------------------------------------
// Cookie-free database functions. Route handlers wrap these with cookie and
// notify glue; tests exercise this layer directly.
// ---------------------------------------------------------------------------

/**
 * Signup = account + first verification code, sent through the notify entry
 * point. The code itself never leaves this function: only the route's success
 * response does, so there is no path that could leak it to the client.
 */
export async function signUpPatient(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<PatientAuthResult<{ accountId: string; verified: boolean }>> {
  const created = await createPatientAccount(input);
  if (!created.ok) return created;

  const email = normalizeEmail(input.email);

  // Demo switch: no real e-mail sender exists yet, so a deployment without one
  // can set PATIENT_EMAIL_VERIFICATION=off and accounts verify at signup.
  // Only the exact value "off" counts; anything else keeps verification on.
  if (process.env.PATIENT_EMAIL_VERIFICATION === "off") {
    await db
      .update(patientAccount)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(patientAccount.id, created.accountId));
    await appendAudit({
      clinicId: null,
      actorType: "patient",
      actorId: created.accountId,
      action: "patient.email_verification_skipped",
      subjectType: "patient_account",
      subjectId: created.accountId,
      metadata: { email },
    });
    return { ok: true, accountId: created.accountId, verified: true };
  }

  const code = await issueVerificationCode(created.accountId);
  await createNotifier().sendVerificationCode({ to: email, code });

  return { ok: true, accountId: created.accountId, verified: false };
}

export async function createPatientAccount(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<PatientAuthResult<{ accountId: string }>> {
  const email = normalizeEmail(input.email);
  const displayName = input.displayName.trim();

  if (!displayName) {
    return { ok: false, error: "name_required" };
  }
  if (!isStrongEnoughPassword(input.password)) {
    return { ok: false, error: "weak_password" };
  }

  const [existing] = await db
    .select({ id: patientAccount.id })
    .from(patientAccount)
    .where(eq(patientAccount.email, email))
    .limit(1);
  if (existing) {
    return { ok: false, error: "email_taken" };
  }

  const passwordHash = await hashPassword(input.password);
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName, passwordHash })
    .returning({ id: patientAccount.id });

  await appendAudit({
    clinicId: null,
    actorType: "patient",
    actorId: row.id,
    action: "patient.signed_up",
    subjectType: "patient_account",
    subjectId: row.id,
    metadata: { email },
  });

  return { ok: true, accountId: row.id };
}

/**
 * Issues the one live code for an account: any previous unconsumed code is
 * consumed first, so only the newest code can ever verify. The caller (route
 * handler) passes the returned plaintext to the notifier and never to the
 * client — only its hash reaches the database.
 */
export async function issueVerificationCode(accountId: string): Promise<string> {
  await db
    .update(verificationCode)
    .set({ consumedAt: new Date() })
    .where(
      and(eq(verificationCode.accountId, accountId), isNull(verificationCode.consumedAt)),
    );

  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  await db.insert(verificationCode).values({
    accountId,
    codeHash: hashToken(code),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  });
  return code;
}

export async function verifyPatientCode(
  emailInput: string,
  code: string,
): Promise<PatientAuthResult<{ accountId: string }>> {
  const email = normalizeEmail(emailInput);
  const [account] = await db
    .select()
    .from(patientAccount)
    .where(eq(patientAccount.email, email))
    .limit(1);
  if (!account) return { ok: false, error: "invalid_code" };

  const [row] = await db
    .select()
    .from(verificationCode)
    .where(
      and(
        eq(verificationCode.accountId, account.id),
        isNull(verificationCode.consumedAt),
      ),
    )
    .limit(1);
  if (!row) return { ok: false, error: "invalid_code" };

  // The attempt cap locks the code before a guesser can run the space.
  if (row.attempts >= MAX_VERIFICATION_ATTEMPTS)
    return { ok: false, error: "invalid_code" };

  if (isExpired(row.expiresAt)) {
    await db
      .update(verificationCode)
      .set({ consumedAt: new Date() })
      .where(eq(verificationCode.id, row.id));
    return { ok: false, error: "invalid_code" };
  }

  if (hashToken(code) !== row.codeHash) {
    const attempts = row.attempts + 1;
    await db
      .update(verificationCode)
      .set(
        attempts >= MAX_VERIFICATION_ATTEMPTS
          ? { attempts, consumedAt: new Date() }
          : { attempts },
      )
      .where(eq(verificationCode.id, row.id));
    return { ok: false, error: "invalid_code" };
  }

  const now = new Date();
  await db
    .update(verificationCode)
    .set({ consumedAt: now })
    .where(eq(verificationCode.id, row.id));
  await db
    .update(patientAccount)
    .set({ emailVerifiedAt: account.emailVerifiedAt ?? now })
    .where(eq(patientAccount.id, account.id));

  await appendAudit({
    clinicId: null,
    actorType: "patient",
    actorId: account.id,
    action: "patient.email_verified",
    subjectType: "patient_account",
    subjectId: account.id,
    metadata: { email },
  });

  return { ok: true, accountId: account.id };
}

export async function authenticatePatient(
  emailInput: string,
  password: string,
): Promise<PatientAuthResult<{ accountId: string }>> {
  const email = normalizeEmail(emailInput);
  const [account] = await db
    .select()
    .from(patientAccount)
    .where(eq(patientAccount.email, email))
    .limit(1);

  if (!account) return { ok: false, error: "invalid_credentials" };

  const valid = await verifyPassword(password, account.passwordHash);
  if (!valid) {
    await appendAudit({
      clinicId: null,
      actorType: "patient",
      actorId: account.id,
      action: "patient.auth_failed",
      subjectType: "patient_account",
      subjectId: account.id,
      metadata: { email },
    });
    return { ok: false, error: "invalid_credentials" };
  }

  if (!account.emailVerifiedAt) return { ok: false, error: "not_verified" };

  return { ok: true, accountId: account.id };
}

export async function createPatientSession(
  accountId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = createToken();
  const expiresAt = sessionExpiry();
  await db.insert(patientSession).values({
    accountId,
    tokenHash: hashToken(token),
    expiresAt,
  });
  return { token, expiresAt };
}

/**
 * Reissues the code for an e-mail. Always reports success whether or not the
 * account exists or is already verified — a resend button must not become an
 * account-enumeration oracle.
 */
export async function resendVerificationCode(emailInput: string): Promise<{ ok: true }> {
  const email = normalizeEmail(emailInput);
  const [account] = await db
    .select({ id: patientAccount.id, verified: patientAccount.emailVerifiedAt })
    .from(patientAccount)
    .where(eq(patientAccount.email, email))
    .limit(1);

  if (account && !account.verified) {
    const code = await issueVerificationCode(account.id);
    await createNotifier().sendVerificationCode({ to: email, code });
  }

  return { ok: true };
}

export async function loadPatientSession(token: string): Promise<CurrentPatient | null> {
  const [row] = await db
    .select({
      id: patientAccount.id,
      email: patientAccount.email,
      displayName: patientAccount.displayName,
      expiresAt: patientSession.expiresAt,
      revokedAt: patientSession.revokedAt,
    })
    .from(patientSession)
    .innerJoin(patientAccount, eq(patientAccount.id, patientSession.accountId))
    .where(eq(patientSession.tokenHash, hashToken(token)))
    .limit(1);

  if (!row || row.revokedAt !== null || isExpired(row.expiresAt)) return null;
  return { id: row.id, email: row.email, displayName: row.displayName };
}

export async function revokePatientSession(token: string): Promise<void> {
  await db
    .update(patientSession)
    .set({ revokedAt: new Date() })
    .where(eq(patientSession.tokenHash, hashToken(token)));
}

// ---------------------------------------------------------------------------
// Cookie glue. Only route handlers call these: they read or write cookies,
// which is exactly what unit tests cannot do.
// ---------------------------------------------------------------------------

export async function signInPatient(
  email: string,
  password: string,
): Promise<PatientAuthResult<{ accountId: string }>> {
  const result = await authenticatePatient(email, password);
  if (!result.ok) return result;

  const { token, expiresAt } = await createPatientSession(result.accountId);
  const store = await cookies();
  store.set(patientSessionCookieName(), token, cookieOptions(expiresAt));

  await appendAudit({
    clinicId: null,
    actorType: "patient",
    actorId: result.accountId,
    action: "patient.signed_in",
    subjectType: "patient_account",
    subjectId: result.accountId,
  });

  return result;
}

export async function getCurrentPatient(): Promise<CurrentPatient | null> {
  const store = await cookies();
  const token = store.get(patientSessionCookieName())?.value;
  if (!token) return null;
  return loadPatientSession(token);
}

export async function signOutPatient(): Promise<void> {
  const store = await cookies();
  const token = store.get(patientSessionCookieName())?.value;

  if (token) {
    // Resolve the account before revoking — revocation hides the session row.
    const patient = await loadPatientSession(token);
    await revokePatientSession(token);
    await appendAudit({
      clinicId: null,
      actorType: "patient",
      actorId: patient?.id ?? null,
      action: "patient.signed_out",
      subjectType: "patient_account",
      subjectId: patient?.id ?? null,
    });
  }

  store.delete(patientSessionCookieName());
}

/**
 * Rotation at half-life, same policy as the doctor session. Only route
 * handlers can set cookies, so this runs from requirePatientApi.
 */
export async function rotatePatientSessionIfDue(): Promise<void> {
  const store = await cookies();
  const token = store.get(patientSessionCookieName())?.value;
  if (!token) return;

  const [row] = await db
    .select({ id: patientSession.id, expiresAt: patientSession.expiresAt })
    .from(patientSession)
    .where(eq(patientSession.tokenHash, hashToken(token)))
    .limit(1);

  if (!row || isExpired(row.expiresAt) || !isRotationDue(row.expiresAt)) return;

  const newToken = createToken();
  const expiresAt = sessionExpiry();
  await db
    .update(patientSession)
    .set({ tokenHash: hashToken(newToken), expiresAt })
    .where(eq(patientSession.id, row.id));

  store.set(patientSessionCookieName(), newToken, cookieOptions(expiresAt));
}
