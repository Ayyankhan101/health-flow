import {
  and,
  eq,
  isNotNull,
  isNull,
  not,
  or,
  sql,
  TransactionRollbackError,
  type AnyColumn,
} from "drizzle-orm";
import { db } from "@/db/client";
import { callSignal, patientProfile, symptomSubmission, userAccount } from "@/db/schema";
import { decryptString, SEALED } from "@/lib/crypto";
import { storedContact } from "./accounts";
import type { Tx } from "./audit";

/** Raw text comparison: the column types would open or seal the value. */
const inPlain = (column: AnyColumn) =>
  and(isNotNull(column), not(sql`${column} ~ ${SEALED}`));

/** Sealing under a second key would lock people out, so the key must open what is there. */
async function assertRightKey(tx: Tx) {
  const { rows } = await tx.execute<{ stored: string }>(sql`
    (select text_cipher as stored from utterance limit 1)
    union all (select content_cipher from report_version limit 1)
    union all (select content_cipher from doctor_document limit 1)
    union all (select email from user_account where email ~ ${SEALED} limit 1)`);
  for (const { stored } of rows) {
    try {
      decryptString(stored);
    } catch {
      throw new Error(
        "PHONE_ENCRYPTION_KEY does not open what this database already holds. Nothing was changed.",
      );
    }
  }
}

/**
 * Encrypts what a release before ADR-0013 stored in plain text. Safe to repeat: a
 * sealed row is not picked up again. Releases before ADR-0013 cannot read the result.
 * A trial run does all of it and then takes it back.
 */
export async function sealExisting({ dryRun = false } = {}) {
  let done = { accounts: 0, profiles: 0, submissions: 0, signals: 0 };
  const run = db.transaction(async (tx) => {
    await assertRightKey(tx);
    const accounts = await tx
      .select({
        id: userAccount.id,
        role: userAccount.role,
        fullName: userAccount.fullName,
        email: userAccount.email,
        mobile: userAccount.mobile,
      })
      .from(userAccount)
      .where(
        or(
          and(isNotNull(userAccount.email), isNull(userAccount.emailIndex)),
          and(isNotNull(userAccount.mobile), isNull(userAccount.mobileIndex)),
          and(eq(userAccount.role, "patient"), inPlain(userAccount.fullName)),
        ),
      )
      .for("no key update");
    for (const { id, role, ...contact } of accounts) {
      await tx
        .update(userAccount)
        .set(storedContact(role, contact))
        .where(eq(userAccount.id, id));
    }

    const profiles = await tx
      .select()
      .from(patientProfile)
      .where(or(inPlain(patientProfile.dateOfBirth), inPlain(patientProfile.gender)))
      .for("no key update");
    for (const { userId, dateOfBirth, gender } of profiles) {
      await tx
        .update(patientProfile)
        .set({ dateOfBirth, gender })
        .where(eq(patientProfile.userId, userId));
    }

    const submissions = await tx
      .select({
        id: symptomSubmission.id,
        redFlagRuleId: symptomSubmission.redFlagRuleId,
      })
      .from(symptomSubmission)
      .where(inPlain(symptomSubmission.redFlagRuleId))
      .for("no key update");
    for (const { id, redFlagRuleId } of submissions) {
      await tx
        .update(symptomSubmission)
        .set({ redFlagRuleId })
        .where(eq(symptomSubmission.id, id));
    }

    const signals = await tx
      .select({ id: callSignal.id, payload: callSignal.payload })
      .from(callSignal)
      .where(sql`jsonb_typeof(${callSignal.payload}) = 'object'`)
      .for("no key update");
    for (const { id, payload } of signals) {
      await tx.update(callSignal).set({ payload }).where(eq(callSignal.id, id));
    }

    done = {
      accounts: accounts.length,
      profiles: profiles.length,
      submissions: submissions.length,
      signals: signals.length,
    };
    if (dryRun) tx.rollback();
  });
  await run.catch((error: unknown) => {
    if (!(dryRun && error instanceof TransactionRollbackError)) throw error;
  });
  return done;
}
