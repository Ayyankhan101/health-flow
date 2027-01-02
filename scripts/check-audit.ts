import "dotenv/config";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { connectionOptions } from "../src/db/config";
import * as schema from "../src/db/schema";
import {
  checkAuditLog,
  recordAuditCheck,
  type Remembered,
} from "../src/lib/server/audit-check";

/**
 * Checks that no entry of the audit log was changed or removed, in the real and in the
 * demo database, whichever the site shows. Fails when one was.
 *
 *   STATE_DIRECTORY=<folder> npx tsx scripts/check-audit.ts
 *
 * The folder keeps the end of each log, as <database>.json: without it, a log whose end
 * was cut off would look whole. An empty file <database>.accept beside it takes the log
 * as it is now. Prints numbers and hashes, never what an entry says. The server runs it
 * every night: deploy/hostinger/healthflow-audit-check.timer.
 */
async function check(url: string, folder: string): Promise<boolean> {
  const pool = new Pool({
    ...connectionOptions(url),
    max: 1,
    statement_timeout: 60_000,
  });
  try {
    const database = drizzle(pool, { schema });
    const { rows } = await pool.query("select current_database() as name");
    const name: string = rows[0].name;
    const memory = join(folder, `${name}.json`);
    const accept = join(folder, `${name}.accept`);
    const remembered: Remembered | undefined = existsSync(memory)
      ? JSON.parse(readFileSync(memory, "utf8"))
      : undefined;

    const { entries, known, breaks, remember } = await checkAuditLog(
      database,
      remembered,
    );
    const accepted = existsSync(accept);
    const whole = accepted || breaks.length === 0;
    await recordAuditCheck(database, {
      entries,
      breaks: whole ? 0 : breaks.length,
      known: remember.known.length,
    });

    for (const { seq, reason } of breaks) {
      console.error(`${name}: BREAK at entry ${seq} (${reason})`);
    }
    if (whole) {
      // Moved into place, so that a full disk never leaves half a file.
      writeFileSync(`${memory}.part`, JSON.stringify(remember), { mode: 0o600 });
      renameSync(`${memory}.part`, memory);
      rmSync(accept, { force: true });
    }
    const result = accepted
      ? `accepted ${breaks.length} break${breaks.length === 1 ? "" : "s"}`
      : breaks.length > 0
        ? `${breaks.length} new, ${known} known`
        : remembered
          ? known > 0
            ? `no new break, ${known} known`
            : "no break"
          : "first check, no break";
    console.log(
      `${name}: ${entries} entries, ${result}. Last entry ${remember.seq} ${remember.hash}`,
    );
    return whole;
  } finally {
    await pool.end();
  }
}

async function main() {
  const folder = process.env.STATE_DIRECTORY;
  if (!folder) throw new Error("STATE_DIRECTORY is not set");
  const urls = [process.env.DATABASE_URL, process.env.DEMO_DATABASE_URL].filter(
    (url): url is string => Boolean(url),
  );
  if (urls.length === 0) throw new Error("DATABASE_URL is not set");
  for (const url of urls) {
    try {
      if (!(await check(url, folder))) process.exitCode = 1;
    } catch (error) {
      // One that cannot be read must not keep the other from being checked.
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
