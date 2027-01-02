import "dotenv/config";
import { Client } from "pg";
import { isLocalDatabase } from "../src/db/config";
import { emptying } from "../src/db/testing";

/** Empties every table of the current product. Migration history and legacy_mvp stay. */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  if (process.env.NODE_ENV === "production")
    throw new Error("Reset is for development only.");
  if (!isLocalDatabase(connectionString)) {
    throw new Error("Reset only runs against a database on this machine.");
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations'",
    );
    const tables = rows.map((row) => `"${row.tablename}"`).join(", ");
    if (tables) await client.query(emptying(tables));
    console.log("database cleared");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
