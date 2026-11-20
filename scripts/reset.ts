import "dotenv/config";
import { Client } from "pg";

const TABLES = [
  "rate_limit",
  "retention_run",
  "audit_event",
  "report_revision",
  "report_item",
  "report",
  "red_flag_event",
  "slot_value",
  "utterance",
  "invitation",
  "consent_record",
  "interview_session",
  "appointment",
  "verification_code",
  "patient_session",
  "patient_account",
  "patient",
  "doctor_session",
  "doctor",
  "clinic",
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(`truncate ${TABLES.join(", ")} restart identity cascade`);
    console.log("database cleared");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
