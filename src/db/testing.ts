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

export async function resetDatabase(): Promise<void> {
  await ensureMigrated();
  await getPool().query(`
    truncate rate_limit, audit_event, call_signal, notification, prescription, payment,
      contact_verification,
      consultation_note, appointment, report_version, slot_value, utterance,
      symptom_submission, consent_record, availability_slot, doctor_document,
      patient_file, doctor_question_set,
      doctor_profile, patient_profile, user_session, user_account
    restart identity cascade
  `);
}

export async function closeDatabase(): Promise<void> {
  await getPool().end();
}
