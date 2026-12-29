import "dotenv/config";
import { getPool } from "../src/db/client";
import { dataConfig, seedPassword } from "../src/db/config";
import { createAdmin, registerDoctor, registerPatient } from "../src/lib/server/accounts";
import { decideDoctor } from "../src/lib/server/admin";
import { addDoctorDocument, addSlots } from "../src/lib/server/doctors";

/**
 * Fictional people for local development. Every password here is a test value:
 * never run this against a database that real people use.
 */
const PASSWORD = "local-demo-password";

const DOCTORS = [
  {
    fullName: "Dr. Demo Ayesha",
    email: "ayesha.doctor@example.test",
    specialty: "General Physician",
    city: "Peshawar",
    qualifications: "MBBS, FCPS",
    registrationNumber: "DEMO-0001",
    languages: "Urdu, English, Pashto",
    yearsExperience: 9,
    gender: "female",
    approve: true,
  },
  {
    fullName: "Dr. Demo Bilal",
    email: "bilal.doctor@example.test",
    specialty: "Cardiologist",
    city: "Lahore",
    qualifications: "MBBS, MRCP",
    registrationNumber: "DEMO-0002",
    languages: "Urdu, English",
    yearsExperience: 12,
    gender: "male",
    approve: true,
  },
  {
    fullName: "Dr. Demo Hina",
    email: "hina.doctor@example.test",
    specialty: "Dermatologist",
    city: "Karachi",
    qualifications: "MBBS",
    registrationNumber: "DEMO-0003",
    languages: "Urdu",
    yearsExperience: 3,
    gender: "female",
    approve: false,
  },
] as const;

const DOCUMENT = Buffer.from("%PDF-1.4\n% fictional verification document\n").toString(
  "base64",
);

async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Seeding is for development only.");
  // The database the seed writes to, which follows DATA_MODE, so the guard checks that one.
  const password = seedPassword(dataConfig().databaseUrl ?? "", process.env, PASSWORD);
  const { rows } = await getPool().query("select 1 from user_account limit 1");
  if (rows.length > 0) {
    console.log("This database already has accounts, so nothing was seeded.");
    return;
  }

  const { userId: adminId } = await createAdmin({
    fullName: "Demo Admin",
    email: "admin@example.test",
    password,
  });
  const { userId: demoPatientId } = await registerPatient({
    fullName: "Demo Patient",
    email: "patient@example.test",
    password,
    locale: "en",
  });
  // The demo patient skips the e-mail code so a logged-in demo takes one step; new sign-ups still verify.
  await getPool().query("update user_account set verified_at = now() where id = $1", [
    demoPatientId,
  ]);

  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  tomorrow.setUTCHours(5, 0, 0, 0); // 10:00 in Pakistan

  for (const { approve, ...doctor } of DOCTORS) {
    const { userId } = await registerDoctor({
      ...doctor,
      password,
      locale: "en",
    });
    await addDoctorDocument(userId, {
      filename: "demo-licence.pdf",
      contentType: "application/pdf",
      data: DOCUMENT,
    });
    if (!approve) continue;
    await decideDoctor(adminId, userId, "approved");
    for (let day = 0; day < 5; day += 1) {
      const startsAt = new Date(tomorrow.getTime() + day * 24 * 60 * 60_000);
      await addSlots(userId, { startsAt, durationMinutes: 20, count: 6 });
    }
  }
  console.log("Seeded. The sign-in details are at the top of scripts/seed.ts.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
