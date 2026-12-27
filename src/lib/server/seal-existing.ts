import { and, eq, isNotNull, isNull, not, or, sql, type AnyColumn } from "drizzle-orm";
import { db } from "@/db/client";
import { callSignal, patientProfile, symptomSubmission, userAccount } from "@/db/schema";
import { storedContact } from "./accounts";

/** Raw text comparison: the column types would open or seal the value. */
const inPlain = (column: AnyColumn) =>
  and(isNotNull(column), not(sql`${column} like 'v1:%'`));

/**
 * Encrypts what a release before ADR-0013 stored in plain text. Safe to repeat: a
 * sealed row is not picked up again. Releases before ADR-0013 cannot read the result.
 */
export function sealExisting() {
  return db.transaction(async (tx) => {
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
      .for("update");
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
      .for("update");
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
      .for("update");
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
      .for("update");
    for (const { id, payload } of signals) {
      await tx.update(callSignal).set({ payload }).where(eq(callSignal.id, id));
    }

    return {
      accounts: accounts.length,
      profiles: profiles.length,
      submissions: submissions.length,
      signals: signals.length,
    };
  });
}
