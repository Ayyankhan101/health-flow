import "dotenv/config";
import { getPool } from "../src/db/client";
import { dataConfig } from "../src/db/config";
import { sealExisting } from "../src/lib/server/seal-existing";

/**
 * Encrypts the personal details an earlier release stored in plain text. Run it once
 * per database, after the release that reads both forms is live: see docs/deployment.md.
 * DATA_MODE picks the database and its key together, so they always match.
 */
async function main() {
  const { mode, databaseUrl } = dataConfig();
  const { hostname, pathname } = new URL(databaseUrl ?? "");
  console.log(`Sealing the ${mode} database: ${hostname}${pathname}`);
  const done = await sealExisting();
  console.log(
    `Sealed ${done.accounts} accounts, ${done.profiles} profiles, ` +
      `${done.submissions} warning flags and ${done.signals} call signals.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
