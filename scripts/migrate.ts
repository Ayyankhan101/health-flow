import "dotenv/config";
import { Client } from "pg";
import { connectionOptions } from "../src/db/config";
import { applyMigrations } from "../src/db/migrate";
import { verificationOn } from "../src/lib/server/verification";
import { paymentsOn } from "../src/packages/payments";

async function main() {
  // Always the real database, whatever DATA_MODE says: a production build must never
  // migrate the demo one. Bring the demo database up to date by hand, see
  // docs/deployment.md ("Demo data on the live site").
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  // A production build runs this first, so a mistyped setting stops the build here
  // instead of reaching patients.
  verificationOn();
  paymentsOn();

  const client = new Client(connectionOptions(connectionString));
  await client.connect();

  try {
    const applied = await applyMigrations(client, undefined, (message) => console.log(message));
    console.log(
      applied.length === 0 ? "database already up to date" : `migrations applied: ${applied.length}`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
