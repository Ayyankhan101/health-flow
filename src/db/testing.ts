import { getPool } from "./client";
import { applyMigrations } from "./migrate";

let migrated = false;

export async function ensureMigrated(): Promise<void> {
  if (migrated) return;
  const pool = getPool();
  await applyMigrations(
    { query: (sql, values) => pool.query(sql, values as never[]) },
    undefined,
    () => {},
  );
  migrated = true;
}

/**
 * For tests and the local reset only. The database refuses to change, delete or empty the
 * audit log (migration 0019); this switches that off for the given statements. Sent as one
 * query, they run as one transaction.
 */
export const despiteAuditRule = (statements: string): string => `
  alter table audit_event disable trigger audit_event_append_only;
  ${statements};
  alter table audit_event enable always trigger audit_event_append_only;
`;

/** Empties tables of a test or local database. */
export const emptying = (tables: string): string =>
  despiteAuditRule(`truncate ${tables} restart identity cascade`);

export async function resetDatabase(): Promise<void> {
  await ensureMigrated();
  await getPool().query(
    emptying(`rate_limit, audit_event, call_signal, notification, prescription, payment,
      contact_verification,
      consultation_note, appointment, report_version, slot_value, utterance,
      symptom_submission, consent_record, availability_slot, doctor_document,
      patient_file, doctor_question_set,
      doctor_profile, patient_profile, user_session, user_account`),
  );
}

export async function closeDatabase(): Promise<void> {
  await getPool().end();
}
