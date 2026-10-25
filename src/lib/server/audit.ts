import { desc, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditEvent } from "@/db/schema";
import { computeHash, type AuditEventInput } from "@/packages/audit";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface AuditInput {
  clinicId: string | null;
  actorType: AuditEventInput["actorType"];
  actorId: string | null;
  action: string;
  subjectType: string | null;
  subjectId: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Serialises writers with an advisory lock so the chain never forks, then links
 * the new event to the previous hash.
 */
export async function appendAuditTx(tx: Tx, input: AuditInput) {
  await tx.execute(sql`select pg_advisory_xact_lock(918273645)`);

  const [previous] = await tx
    .select({ hash: auditEvent.hash })
    .from(auditEvent)
    .orderBy(desc(auditEvent.seq))
    .limit(1);

  const createdAt = new Date();
  const event: AuditEventInput = {
    action: input.action,
    actorType: input.actorType,
    actorId: input.actorId,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    metadata: input.metadata ?? {},
    createdAt: createdAt.toISOString(),
  };

  const hash = computeHash(previous?.hash ?? null, event);

  const [row] = await tx
    .insert(auditEvent)
    .values({
      clinicId: input.clinicId,
      actorType: input.actorType,
      actorId: input.actorId,
      action: input.action,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      metadata: input.metadata ?? {},
      prevHash: previous?.hash ?? null,
      hash,
      createdAt,
    })
    .returning();

  return row;
}

export async function appendAudit(input: AuditInput) {
  return db.transaction((tx) => appendAuditTx(tx, input));
}
