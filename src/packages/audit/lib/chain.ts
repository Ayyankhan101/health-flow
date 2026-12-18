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

export interface ChainVerification {
  valid: boolean;
  brokenAtId: string | null;
  reason: "hash_mismatch" | "link_mismatch" | null;
}

/** Recomputes the whole chain; use it in a nightly check and before exporting. */
export function verifyChain(records: readonly AuditEventRecord[]): ChainVerification {
  let prevHash: string | null = null;

  for (const record of records) {
    const expected = computeHash(prevHash, {
      action: record.action,
      actorType: record.actorType,
      actorId: record.actorId,
      subjectType: record.subjectType,
      subjectId: record.subjectId,
      metadata: record.metadata ?? {},
      createdAt: record.createdAt,
    });

    if (record.prevHash !== prevHash) {
      return { valid: false, brokenAtId: record.id, reason: "link_mismatch" };
    }
    if (expected !== record.hash) {
      return { valid: false, brokenAtId: record.id, reason: "hash_mismatch" };
    }
    prevHash = record.hash;
  }

  return { valid: true, brokenAtId: null, reason: null };
}
