import { timingSafeEqual } from "node:crypto";
import { randomInt } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { contactVerification, userAccount } from "@/db/schema";
import { hashToken } from "@/packages/tenancy";
import { appendAuditTx } from "./audit";
import { AppError } from "./errors";
import { consumeRateLimit } from "./rate-limit";

const CODE_LIFETIME_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
/** Codes a person may ask for per quarter of an hour. */
const ISSUE_LIMIT = 5;

const hashCode = (userId: string, code: string) => hashToken(`${userId}:${code}`);

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * How the code reaches the person. Only "screen" exists: the code is handed back
 * so the page can show it, which proves nothing about owning the address. A real
 * e-mail or SMS sender slots in here (VERIFICATION_DELIVERY=...) with no change to
 * the rest of the flow.
 */
function deliveryFor(env: Record<string, string | undefined>): "screen" {
  const requested = (env.VERIFICATION_DELIVERY ?? "screen").toLowerCase();
  if (requested !== "screen") {
    throw new Error(
      `VERIFICATION_DELIVERY=${requested} is not implemented; only "screen" is available`,
    );
  }
  return "screen";
}

async function unverifiedAccount(userId: string) {
  const [row] = await db
    .select({ verifiedAt: userAccount.verifiedAt })
    .from(userAccount)
    .where(eq(userAccount.id, userId));
  if (!row) throw new AppError("not_found", 404);
  if (row.verifiedAt) throw new AppError("already_verified", 409);
}

/** A new code for the account; any earlier unused code stops working. */
export async function issueVerification(
  userId: string,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env,
): Promise<{ code: string | null }> {
  deliveryFor(env);
  await unverifiedAccount(userId);
  const limit = await consumeRateLimit(`verify:${userId}`, ISSUE_LIMIT, 15 * 60);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.transaction(async (tx) => {
    await tx
      .update(contactVerification)
      .set({ consumedAt: now })
      .where(
        and(
          eq(contactVerification.userId, userId),
          isNull(contactVerification.consumedAt),
        ),
      );
    await tx.insert(contactVerification).values({
      userId,
      codeHash: hashCode(userId, code),
      expiresAt: new Date(now.getTime() + CODE_LIFETIME_MS),
    });
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: userId,
      action: "verification.issued",
      subjectType: "user_account",
      subjectId: userId,
    });
  });
  return { code };
}

/** Checks the code, and on a match marks the account verified. */
export async function confirmVerification(
  userId: string,
  code: string,
  now: Date = new Date(),
): Promise<void> {
  await unverifiedAccount(userId);
  const [row] = await db
    .select()
    .from(contactVerification)
    .where(
      and(eq(contactVerification.userId, userId), isNull(contactVerification.consumedAt)),
    )
    .orderBy(desc(contactVerification.createdAt))
    .limit(1);
  if (!row) throw new AppError("invalid_code", 400);
  if (row.expiresAt.getTime() <= now.getTime()) throw new AppError("code_expired", 400);
  if (row.attempts >= MAX_ATTEMPTS) throw new AppError("too_many_attempts", 429);

  if (!sameHash(row.codeHash, hashCode(userId, code.trim()))) {
    await db
      .update(contactVerification)
      .set({ attempts: row.attempts + 1 })
      .where(eq(contactVerification.id, row.id));
    throw new AppError("invalid_code", 400);
  }

  await db.transaction(async (tx) => {
    await tx
      .update(contactVerification)
      .set({ consumedAt: now })
      .where(eq(contactVerification.id, row.id));
    await tx
      .update(userAccount)
      .set({ verifiedAt: now })
      .where(eq(userAccount.id, userId));
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: userId,
      action: "account.verified",
      subjectType: "user_account",
      subjectId: userId,
    });
  });
}

/** Booking and intake need a verified contact; doctors and admins are never asked. */
export async function assertVerified(userId: string): Promise<void> {
  const [row] = await db
    .select({ verifiedAt: userAccount.verifiedAt })
    .from(userAccount)
    .where(eq(userAccount.id, userId));
  if (!row?.verifiedAt) throw new AppError("verification_required", 403);
}
