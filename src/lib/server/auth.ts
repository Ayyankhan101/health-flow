import { cookies } from "next/headers";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { doctor, doctorSession } from "@/db/schema";
import {
  createToken,
  hashToken,
  isExpired,
  normalizeEmail,
  SESSION_TTL_MS,
  sessionExpiry,
  verifyPassword,
} from "@/packages/tenancy";
import { appendAudit } from "./audit";

export const SESSION_COOKIE = "hf_session";

/**
 * `__Host-` requires Secure, path=/ and no Domain — exactly what cookieOptions
 * sets whenever this returns true. Development and plain-HTTP production
 * (`COOKIE_SECURE=0`) keep the plain name because local cookies are not Secure.
 */
export function sessionCookieSecure(
  env: { NODE_ENV?: string; COOKIE_SECURE?: string } = process.env,
): boolean {
  return (
    env.COOKIE_SECURE === "1" ||
    (env.NODE_ENV === "production" && env.COOKIE_SECURE !== "0")
  );
}

export function sessionCookieName(
  env: { NODE_ENV?: string; COOKIE_SECURE?: string } = process.env,
): string {
  // The prefix is only legal when the cookie is Secure, so the two move together.
  return sessionCookieSecure(env) ? `__Host-${SESSION_COOKIE}` : SESSION_COOKIE;
}

/**
 * Rotate when at most half the session lifetime remains, so an active doctor
 * never rides a token past the point where a fresh sign-in would have replaced
 * it. The absolute expiry guard still applies underneath.
 */
export function isRotationDue(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() - now.getTime() <= SESSION_TTL_MS / 2;
}

export interface CurrentDoctor {
  id: string;
  clinicId: string;
  email: string;
  displayName: string;
  role: "doctor" | "admin";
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

export async function signIn(
  emailInput: string,
  password: string,
): Promise<{ ok: true; doctorId: string } | { ok: false; error: string }> {
  const email = normalizeEmail(emailInput);
  const [row] = await db.select().from(doctor).where(eq(doctor.email, email)).limit(1);

  if (!row || !row.active) {
    return { ok: false, error: "Those details did not match an active account." };
  }

  const valid = await verifyPassword(password, row.passwordHash);
  if (!valid) {
    await appendAudit({
      clinicId: row.clinicId,
      actorType: "doctor",
      actorId: row.id,
      action: "auth.failed",
      subjectType: "doctor",
      subjectId: row.id,
      metadata: { email },
    });
    return { ok: false, error: "Those details did not match an active account." };
  }

  const token = createToken();
  const expiresAt = sessionExpiry();

  await db.insert(doctorSession).values({
    doctorId: row.id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  const store = await cookies();
  store.set(sessionCookieName(), token, cookieOptions(expiresAt));

  await appendAudit({
    clinicId: row.clinicId,
    actorType: "doctor",
    actorId: row.id,
    action: "auth.signed_in",
    subjectType: "doctor",
    subjectId: row.id,
  });

  return { ok: true, doctorId: row.id };
}

export async function getCurrentDoctor(): Promise<CurrentDoctor | null> {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value;
  if (!token) return null;

  const [row] = await db
    .select({
      id: doctor.id,
      clinicId: doctor.clinicId,
      email: doctor.email,
      displayName: doctor.displayName,
      role: doctor.role,
      active: doctor.active,
      expiresAt: doctorSession.expiresAt,
      revokedAt: doctorSession.revokedAt,
    })
    .from(doctorSession)
    .innerJoin(doctor, eq(doctor.id, doctorSession.doctorId))
    .where(
      and(
        eq(doctorSession.tokenHash, hashToken(token)),
        isNull(doctorSession.revokedAt),
        or(eq(doctor.active, true)),
      ),
    )
    .limit(1);

  if (!row || isExpired(row.expiresAt) || !row.active) return null;

  return {
    id: row.id,
    clinicId: row.clinicId,
    email: row.email,
    displayName: row.displayName,
    role: row.role === "admin" ? "admin" : "doctor",
  };
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value;

  if (token) {
    await db
      .update(doctorSession)
      .set({ revokedAt: new Date() })
      .where(eq(doctorSession.tokenHash, hashToken(token)));
  }

  store.delete(sessionCookieName());
}

/**
 * Issue a fresh session token when the current one is past half its lifetime.
 * Only route handlers can set cookies (server components cannot), so this is
 * called from authenticated mutation paths via requireDoctorApi — an active
 * doctor navigates and mutates often enough that rotation happens well before
 * the absolute expiry. The rotated row keeps its id; only the token hash and
 * expiry change, so the old token stops working immediately.
 */
export async function rotateSessionIfDue(): Promise<void> {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value;
  if (!token) return;

  const [row] = await db
    .select({
      id: doctorSession.id,
      doctorId: doctorSession.doctorId,
      clinicId: doctor.clinicId,
      expiresAt: doctorSession.expiresAt,
      revokedAt: doctorSession.revokedAt,
    })
    .from(doctorSession)
    .innerJoin(doctor, eq(doctor.id, doctorSession.doctorId))
    .where(eq(doctorSession.tokenHash, hashToken(token)))
    .limit(1);

  if (!row || row.revokedAt !== null || isExpired(row.expiresAt)) return;
  if (!isRotationDue(row.expiresAt)) return;

  const newToken = createToken();
  const expiresAt = sessionExpiry();

  await db
    .update(doctorSession)
    .set({ tokenHash: hashToken(newToken), expiresAt })
    .where(eq(doctorSession.id, row.id));

  store.set(sessionCookieName(), newToken, cookieOptions(expiresAt));

  await appendAudit({
    clinicId: row.clinicId,
    actorType: "doctor",
    actorId: row.doctorId,
    action: "auth.session_rotated",
    subjectType: "doctor",
    subjectId: row.doctorId,
  });
}

/**
 * Mutations must come from our own origin; the session cookie is SameSite=Lax.
 * Fails closed in production when APP_ORIGIN is unset (set APP_ORIGIN or a
 * cross-origin request is refused); local development stays usable.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const expected = process.env.APP_ORIGIN;
  const isProduction = process.env.NODE_ENV === "production";
  if (!expected) return !isProduction;

  try {
    return new URL(origin).origin === new URL(expected).origin;
  } catch {
    return false;
  }
}
