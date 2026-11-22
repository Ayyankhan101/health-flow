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
    truncate rate_limit, retention_run, audit_event, report_revision, report_item, report,
      red_flag_event, slot_value, utterance, invitation, consent_record, interview_session,
      payment, appointment, verification_code, patient_session, patient_account, patient,
      doctor_session, doctor, clinic
    restart identity cascade
  `);
}

export async function closeDatabase(): Promise<void> {
  await getPool().end();
}
