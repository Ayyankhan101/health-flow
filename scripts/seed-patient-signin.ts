import "dotenv/config";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { applyMigrations } from "../src/db/migrate";
import { hashPassword } from "../src/packages/tenancy";
import { encryptString } from "../src/lib/crypto";

/**
 * Creates the verified patient sign-in account (and its linked patient row)
 * without touching anything else — unlike db:seed, which truncates every
 * table and must never run against an environment that holds real data.
 *
 *   DATABASE_URL=postgresql://… npx tsx scripts/seed-patient-signin.ts
 *
 * Idempotent: an existing account or patient row is left as it is.
 */
const EMAIL = "patient@bashir.clinic";
const PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const client = new Client({ connectionString });
  await client.connect();
  await applyMigrations(client);
  const db = drizzle(client, { schema });

  try {
    const [clinic] = await db.select().from(schema.clinic).limit(1);
    if (!clinic) throw new Error("no clinic found — run npm run db:seed first");

    let [account] = await db
      .select()
      .from(schema.patientAccount)
      .where(eq(schema.patientAccount.email, EMAIL))
      .limit(1);

    if (account) {
      console.log(`account already present: ${EMAIL}`);
    } else {
      [account] = await db
        .insert(schema.patientAccount)
        .values({
          email: EMAIL,
          displayName: "Ahmed Raza",
          passwordHash: await hashPassword(PASSWORD),
          emailVerifiedAt: new Date(),
        })
        .returning();
      console.log(`created account: ${EMAIL}`);
    }

    const [linked] = await db
      .select({ id: schema.patient.id })
      .from(schema.patient)
      .where(eq(schema.patient.accountId, account.id))
      .limit(1);

    if (linked) {
      console.log("patient row already linked");
    } else {
      await db.insert(schema.patient).values({
        clinicId: clinic.id,
        accountId: account.id,
        firstName: "Ahmed",
        phoneCipher: encryptString("+92 300 1234567"),
        sex: "male",
        birthYear: 1991,
      });
      console.log("linked patient row created");
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
