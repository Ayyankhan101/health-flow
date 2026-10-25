import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface Queryable {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;
}

/**
 * Applies pending SQL files in order inside a transaction, tracking them in
 * `schema_migrations`. Plain SQL keeps Neon and the local cluster identical.
 */
export async function applyMigrations(
  client: Queryable,
  migrationsDir = join(process.cwd(), "migrations"),
  log: (message: string) => void = () => {},
): Promise<string[]> {
  await client.query(`
    create table if not exists schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const appliedResult = await client.query("select id from schema_migrations");
  const applied = new Set(
    (appliedResult.rows as { id: string }[]).map((row) => row.id),
  );

  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(migrationsDir, file), "utf8");

    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (id) values ($1)", [file]);
      await client.query("commit");
      newlyApplied.push(file);
      log(`applied ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }

  return newlyApplied;
}
