import { createHash, randomBytes } from "node:crypto";

/** SRS NFR: a session ends after 30 minutes without a request. */
export const SESSION_IDLE_MS = 30 * 60 * 1000;
/** And it never lasts longer than this, however busy. */
export const SESSION_MAX_MS = 12 * 60 * 60 * 1000;

/**
 * Tokens are random 256-bit values. Only their SHA-256 hash is stored, so a
 * database leak does not hand out live sessions.
 */
export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** When a session seen at `now` should expire, given when it was signed in. */
export function sessionExpiry(now: Date, signedInAt: Date): Date {
  return new Date(
    Math.min(now.getTime() + SESSION_IDLE_MS, signedInAt.getTime() + SESSION_MAX_MS),
  );
}

export function isExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * One stored form per number (+923001234567), so the same phone cannot register
 * twice. A leading 0 is read as a Pakistani number.
 */
export function normalizeMobile(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[+\d\s\-()]+$/.test(trimmed)) return null;
  const compact = trimmed.replace(/[\s\-()]/g, "");
  let digits: string;
  if (compact.startsWith("+")) digits = compact;
  else if (compact.startsWith("00")) digits = `+${compact.slice(2)}`;
  else if (compact.startsWith("0")) digits = `+92${compact.slice(1)}`;
  else return null;
  return /^\+[1-9]\d{9,14}$/.test(digits) ? digits : null;
}
