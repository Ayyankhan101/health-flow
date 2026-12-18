import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { hashToken } from "@/packages/tenancy";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export const LOGIN_IP_LIMIT = 10;
export const LOGIN_ACCOUNT_LIMIT = 20;

/** Fixed-window counter keyed by IP hash or account. */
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
 * Sign-in is capped per IP (keeps password spraying slow) and per account (stops
 * a distributed attack spreading attempts thinly across IPs). The identifier is
 * folded first so padding, case or spacing cannot mint fresh buckets.
 */
export async function consumeLoginRateLimits(
  ipHash: string,
  identifier: string,
): Promise<RateLimitResult> {
  const byIp = await consumeRateLimit(`login:${ipHash}`, LOGIN_IP_LIMIT, 60);
  if (!byIp.allowed) return { allowed: false, remaining: byIp.remaining };

  const folded = identifier.toLowerCase().replace(/[\s\-()]/g, "");
  const byAccount = await consumeRateLimit(
    `login-account:${hashToken(folded)}`,
    LOGIN_ACCOUNT_LIMIT,
    60,
  );
  if (!byAccount.allowed) return { allowed: false, remaining: byAccount.remaining };

  return { allowed: true, remaining: Math.min(byIp.remaining, byAccount.remaining) };
}
