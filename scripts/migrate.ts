import "dotenv/config";
import { Client } from "pg";
import { connectionOptions } from "../src/db/config";
import { applyMigrations } from "../src/db/migrate";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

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
