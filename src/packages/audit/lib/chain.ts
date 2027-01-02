import { createHash } from "node:crypto";

export interface AuditEventInput {
  action: string;
  actorType: "doctor" | "patient" | "admin" | "system";
  actorId: string | null;
  subjectType: string | null;
  subjectId: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditEventRecord extends AuditEventInput {
  id: string;
  prevHash: string | null;
  hash: string;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, stableValue(entry)]),
    );
  }
  return value;
}

/** Deterministic serialisation: key order cannot change the hash. */
export function canonicalise(event: AuditEventInput): string {
  return JSON.stringify(stableValue(event));
}

export function computeHash(prevHash: string | null, event: AuditEventInput): string {
  return createHash("sha256")
    .update(`${prevHash ?? "genesis"}\n${canonicalise(event)}`, "utf8")
    .digest("hex");
}

export interface ChainBreak {
  id: string;
  reason: "hash_mismatch" | "link_mismatch";
  /** Of this entry and its place, as both stand now. Any further change gives another. */
  fingerprint: string;
}

export interface ChainVerification {
  valid: boolean;
  /** The first break; `breaks` has them all. */
  brokenAtId: string | null;
  reason: ChainBreak["reason"] | null;
  breaks: ChainBreak[];
}

/**
 * Recomputes the chain, or the part of it after the entry with `prevHash`. After a break
 * it goes on from what that entry says, so that one break does not hide the next.
 *
 * The chain holds no secret. It shows an entry that was changed, removed or moved, but not
 * that the end was cut off or that everything was computed again: for that, compare the
 * last hash with one kept elsewhere.
 */
export function verifyChain(
  records: readonly AuditEventRecord[],
  prevHash: string | null = null,
): ChainVerification {
  const breaks: ChainBreak[] = [];
  let previous = prevHash;

  for (const record of records) {
    const expected = computeHash(previous, {
      action: record.action,
      actorType: record.actorType,
      actorId: record.actorId,
      subjectType: record.subjectType,
      subjectId: record.subjectId,
      metadata: record.metadata ?? {},
      createdAt: record.createdAt,
    });

    if (record.prevHash !== previous || record.hash !== expected) {
      breaks.push({
        id: record.id,
        reason: record.prevHash !== previous ? "link_mismatch" : "hash_mismatch",
        fingerprint: createHash("sha256")
          .update([expected, record.prevHash, record.hash].join("\n"), "utf8")
          .digest("hex"),
      });
    }
    previous = record.hash;
  }

  const first = breaks[0];
  return {
    valid: !first,
    brokenAtId: first?.id ?? null,
    reason: first?.reason ?? null,
    breaks,
  };
}
