import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { hashToken, normalizeEmail } from "@/packages/tenancy";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export const LOGIN_IP_LIMIT = 10;
export const LOGIN_EMAIL_LIMIT = 20;

// Patient auth (login and e-mail verification codes) gets its own buckets:
// filling the doctor login counters must never lock patients out, or vice
// versa — they are different actors hammering different endpoints.
export const PATIENT_LOGIN_IP_LIMIT = 10;
export const PATIENT_LOGIN_EMAIL_LIMIT = 20;
export const PATIENT_OTP_IP_LIMIT = 6;
export const PATIENT_OTP_EMAIL_LIMIT = 6;
export const PATIENT_OTP_WINDOW_SECONDS = 600;

/** Fixed-window counter keyed by IP hash or invitation hash. */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);

  const [row] = await db
    .insert(rateLimit)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimit.key, rateLimit.windowStart],
      set: { count: sql`${rateLimit.count} + 1` },
    })
    .returning({ count: rateLimit.count });

  const count = row?.count ?? 1;
  return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
}

/**
 * Login is capped per IP (keeps password spraying slow) and per e-mail (stops a
 * distributed attack spreading attempts thinly across IPs). The e-mail hash is
 * normalised first so padding or case cannot mint fresh buckets.
 */
export async function consumeLoginRateLimits(
  ipHash: string,
  email: string,
): Promise<RateLimitResult> {
  const byIp = await consumeRateLimit(`login:${ipHash}`, LOGIN_IP_LIMIT, 60);
  if (!byIp.allowed) return { allowed: false, remaining: byIp.remaining };

  const byEmail = await consumeRateLimit(
    `login-email:${hashToken(normalizeEmail(email))}`,
    LOGIN_EMAIL_LIMIT,
    60,
  );
  if (!byEmail.allowed) return { allowed: false, remaining: byEmail.remaining };

  return { allowed: true, remaining: Math.min(byIp.remaining, byEmail.remaining) };
}

/**
 * Patient sign-in, capped per IP and per e-mail on `patient-login:` scopes so
 * the counters never mix with the doctor login buckets above.
 */
export async function consumePatientLoginRateLimits(
  ipHash: string,
  email: string,
): Promise<RateLimitResult> {
  const byIp = await consumeRateLimit(`patient-login:${ipHash}`, PATIENT_LOGIN_IP_LIMIT, 60);
  if (!byIp.allowed) return { allowed: false, remaining: byIp.remaining };

  const byEmail = await consumeRateLimit(
    `patient-login-email:${hashToken(normalizeEmail(email))}`,
    PATIENT_LOGIN_EMAIL_LIMIT,
    60,
  );
  if (!byEmail.allowed) return { allowed: false, remaining: byEmail.remaining };

  return { allowed: true, remaining: Math.min(byIp.remaining, byEmail.remaining) };
}

/**
 * E-mail verification codes (signup, verify, resend) are brute-force targets,
 * so they get a longer window and their own `patient-otp:` scopes. The code
 * itself also carries an attempt cap in the database; this only bounds the
 * rate at which codes can be requested or guessed from one place.
 */
export async function consumePatientOtpRateLimits(
  ipHash: string,
  email: string,
): Promise<RateLimitResult> {
  const byIp = await consumeRateLimit(
    `patient-otp:${ipHash}`,
    PATIENT_OTP_IP_LIMIT,
    PATIENT_OTP_WINDOW_SECONDS,
  );
  if (!byIp.allowed) return { allowed: false, remaining: byIp.remaining };

  const byEmail = await consumeRateLimit(
    `patient-otp-email:${hashToken(normalizeEmail(email))}`,
    PATIENT_OTP_EMAIL_LIMIT,
    PATIENT_OTP_WINDOW_SECONDS,
  );
  if (!byEmail.allowed) return { allowed: false, remaining: byEmail.remaining };

  return { allowed: true, remaining: Math.min(byIp.remaining, byEmail.remaining) };
}
