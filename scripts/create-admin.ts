import "dotenv/config";
import { getPool } from "../src/db/client";
import { createAdmin } from "../src/lib/server/accounts";

/**
 * The only way to make an administrator (there is no route for it):
 *   ADMIN_NAME="..." ADMIN_EMAIL="..." ADMIN_PASSWORD="..." npm run admin:create
 * The password comes from the environment so it is not left in the process list.
 */
async function main() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error(
      "Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (12 characters or more).",
    );
  }
  await createAdmin({
    fullName: ADMIN_NAME,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  console.log(`Administrator created: ${ADMIN_EMAIL}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
