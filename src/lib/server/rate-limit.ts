import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { contactIndex } from "@/lib/crypto";
import { normalizeEmail, normalizeMobile } from "@/packages/tenancy";
import { AppError } from "./errors";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export const LOGIN_IP_LIMIT = 10;
export const LOGIN_ACCOUNT_LIMIT = 20;
const KEPT_MS = 24 * 60 * 60 * 1000;

const windowStartOf = (windowSeconds: number) => {
  const windowMs = windowSeconds * 1000;
  return new Date(Math.floor(Date.now() / windowMs) * windowMs);
};

/** Fixed-window counter keyed by IP hash or account. */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const windowStart = windowStartOf(windowSeconds);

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
 * Counts one try and refuses the one over the limit. A window of more than a minute is
 * not answered with "wait a minute": the person is told to come back in a few minutes.
 */
export async function takeRate(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  if ((await consumeRateLimit(key, limit, windowSeconds)).allowed) return;
  throw new AppError(windowSeconds > 60 ? "rate_limited_later" : "rate_limited", 429);
}

/** Gives one counted try back, when it failed through no fault of the person. */
export async function giveBackRate(key: string, windowSeconds: number): Promise<void> {
  await db
    .update(rateLimit)
    .set({ count: sql`greatest(${rateLimit.count} - 1, 0)` })
    .where(
      and(
        eq(rateLimit.key, key),
        eq(rateLimit.windowStart, windowStartOf(windowSeconds)),
      ),
    );
}

/** Forgets the tries counted under a key, once the person has shown who they are. */
export async function clearRate(key: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, key));
}

/**
 * Sign-in is capped per IP (keeps password spraying slow) and per account (stops
 * a distributed attack spreading attempts thinly across IPs). The identifier is
 * folded first so padding, case or spacing cannot mint fresh buckets.
 */
export async function consumeLoginRateLimits(
  ipHash: string,
  identifier: string,
): Promise<RateLimitResult> {
  // Who tried to sign in is not kept for longer than it can matter.
  await db
    .delete(rateLimit)
    .where(lt(rateLimit.windowStart, new Date(Date.now() - KEPT_MS)));

  const byIp = await consumeRateLimit(`login:${ipHash}`, LOGIN_IP_LIMIT, 60);
  if (!byIp.allowed) return { allowed: false, remaining: byIp.remaining };

  // The form sign-in itself reads: 0300…, +92300… and 0092300… are one account.
  const folded = identifier.includes("@")
    ? normalizeEmail(identifier)
    : (normalizeMobile(identifier) ?? identifier.toLowerCase().replace(/[\s\-()]/g, ""));
  const byAccount = await consumeRateLimit(
    // Keyed: a plain hash of a mobile number is found by trying every number.
    `login-account:${contactIndex(folded)}`,
    LOGIN_ACCOUNT_LIMIT,
    60,
  );
  if (!byAccount.allowed) return { allowed: false, remaining: byAccount.remaining };

  return { allowed: true, remaining: Math.min(byIp.remaining, byAccount.remaining) };
}
