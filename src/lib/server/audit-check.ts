import { asc, desc, eq, sql } from "drizzle-orm";
import { db, type Db } from "@/db/client";
import { auditEvent } from "@/db/schema";
import { verifyChain, type ChainBreak } from "@/packages/audit";
import { appendAuditTx } from "./audit";

/** What a check leaves for the next one. It is kept outside the database. */
export interface Remembered {
  /** The last entry of the log, 0 and null while it was empty. */
  seq: number;
  hash: string | null;
  /** The breaks a person has accepted, by fingerprint. */
  known: string[];
}

export interface LogBreak {
  seq: number;
  /** `end_missing`: the entry that was the last one is gone or is another one now. */
  reason: ChainBreak["reason"] | "end_missing";
}

/**
 * Reads the whole audit log and looks for entries that were changed, removed or put in
 * between. Page by page, without one long transaction: writers wait for each other, so
 * a new entry only ever comes after the last one.
 */
export async function checkAuditLog(
  database: Db,
  remembered?: Remembered,
  pageSize = 1000,
) {
  const accepted = new Set(remembered?.known);
  const breaks: LogBreak[] = [];
  const found: string[] = [];
  let entries = 0;
  let last: { seq: number; id: string; hash: string } | undefined;
  let endSeen = !remembered?.hash;

  for (;;) {
    const page = await database
      .select()
      .from(auditEvent)
      .where(
        // The id as well: a number that is there twice must not hide an entry.
        last && sql`(${auditEvent.seq}, ${auditEvent.id}) > (${last.seq}, ${last.id})`,
      )
      .orderBy(asc(auditEvent.seq), asc(auditEvent.id))
      .limit(pageSize);

    const seqOf = new Map(page.map((row) => [row.id, row.seq]));
    const records = page.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    }));
    for (const { id, reason, fingerprint } of verifyChain(records, last?.hash).breaks) {
      found.push(fingerprint);
      if (!accepted.has(fingerprint)) breaks.push({ seq: seqOf.get(id)!, reason });
    }
    endSeen ||= page.some(
      (row) => row.seq === remembered?.seq && row.hash === remembered.hash,
    );
    entries += page.length;
    last = page.at(-1) ?? last;
    if (page.length < pageSize) break;
  }
  if (!endSeen) breaks.push({ seq: remembered!.seq, reason: "end_missing" });

  return {
    entries,
    /** Breaks that are not new. */
    known: found.filter((fingerprint) => accepted.has(fingerprint)).length,
    /** The new ones. */
    breaks,
    /** For the next check, once a person knows of every break or there is none. */
    remember: {
      seq: last?.seq ?? 0,
      hash: last?.hash ?? null,
      known: found,
    } satisfies Remembered,
  };
}

/** Writes into the log that it was checked. The administrator's overview reads it. */
export function recordAuditCheck(
  database: Db,
  metadata: { entries: number; breaks: number; known: number },
) {
  return database.transaction((tx) =>
    appendAuditTx(tx, {
      actorType: "system",
      actorId: null,
      action: "audit.checked",
      subjectType: null,
      subjectId: null,
      metadata,
    }),
  );
}

/** It runs every night, so after two days one was missed. */
const LATE_MS = 2 * 24 * 60 * 60 * 1000;

export type AuditLogState =
  { state: "never" } | { state: "fine" | "late" | "broken"; checkedAt: Date };

/** What the last nightly check said about the log of the data on show. */
export async function auditLogState(now: Date = new Date()): Promise<AuditLogState> {
  const [check] = await db
    .select({ metadata: auditEvent.metadata, checkedAt: auditEvent.createdAt })
    .from(auditEvent)
    .where(eq(auditEvent.action, "audit.checked"))
    .orderBy(desc(auditEvent.seq))
    .limit(1);
  if (!check) return { state: "never" };
  const { checkedAt, metadata } = check;
  if (metadata.breaks !== 0) return { state: "broken", checkedAt };
  const late = now.getTime() - checkedAt.getTime() > LATE_MS;
  return { state: late ? "late" : "fine", checkedAt };
}
