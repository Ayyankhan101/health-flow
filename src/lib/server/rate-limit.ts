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
