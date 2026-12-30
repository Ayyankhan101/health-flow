import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { consentRecord, type StoredLocale } from "@/db/schema";
import { CONSENT_VERSION } from "@/packages/tenancy";
import { appendAuditTx, type Tx } from "./audit";
import { AppError } from "./errors";

/** The patient's current, unwithdrawn consent to the current text, if any. */
export async function activeConsent(patientId: string) {
  const [row] = await db
    .select()
    .from(consentRecord)
    .where(
      and(
        eq(consentRecord.patientId, patientId),
        eq(consentRecord.consentVersion, CONSENT_VERSION),
        isNull(consentRecord.withdrawnAt),
      ),
    )
    .orderBy(desc(consentRecord.grantedAt))
    .limit(1);
  return row ?? null;
}

/**
 * The consent that is in force, held until the transaction ends. Words stored in
 * it are stored under a consent that cannot be withdrawn meanwhile: the withdrawal
 * waits, or this finds it done. Take it after the submission's lock and before the
 * audit lock, the order everything else uses, so it cannot deadlock.
 */
export async function holdConsent(tx: Tx, patientId: string, code = "consent_required") {
  const [row] = await tx
    .select()
    .from(consentRecord)
    .where(
      and(
        eq(consentRecord.patientId, patientId),
        eq(consentRecord.consentVersion, CONSENT_VERSION),
        isNull(consentRecord.withdrawnAt),
      ),
    )
    .orderBy(desc(consentRecord.grantedAt))
    .limit(1)
    .for("share");
  if (!row) throw new AppError(code, 403);
  return row;
}

export async function grantConsent(
  patientId: string,
  context: { locale: StoredLocale; ipHash?: string; userAgentHash?: string },
) {
  const existing = await activeConsent(patientId);
  if (existing) return existing;

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(consentRecord)
      .values({ ...context, patientId, consentVersion: CONSENT_VERSION })
      .returning();
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "consent.granted",
      subjectType: "consent_record",
      subjectId: row!.id,
      metadata: { version: CONSENT_VERSION },
    });
    return row!;
  });
}

/** Blocks further AI processing. What was already recorded stays on record. */
export async function withdrawConsent(patientId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const rows = await tx
      .update(consentRecord)
      .set({ withdrawnAt: new Date() })
      .where(
        and(eq(consentRecord.patientId, patientId), isNull(consentRecord.withdrawnAt)),
      )
      .returning({ id: consentRecord.id });
    for (const row of rows) {
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "consent.withdrawn",
        subjectType: "consent_record",
        subjectId: row.id,
      });
    }
  });
}
