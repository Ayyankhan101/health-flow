import { db, getPool } from "../src/db/client";
import { userAccount, type StoredLocale } from "../src/db/schema";
import { createAdmin, registerDoctor, registerPatient } from "../src/lib/server/accounts";
import { decideDoctor } from "../src/lib/server/admin";
import { bookAppointment, cancelAppointment } from "../src/lib/server/appointments";
import { grantConsent } from "../src/lib/server/consent";
import { finishConsultation } from "../src/lib/server/consultation";
import { addDoctorDocument, addSlots, freeSlots } from "../src/lib/server/doctors";
import { startIntake } from "../src/lib/server/intake";
import { confirmPayment, startPayment } from "../src/lib/server/payment";
import { saveReport } from "../src/lib/server/reports";
import { reviewReport } from "../src/lib/server/review";
import { AppError } from "../src/lib/server/errors";
import { FakePaymentProvider, paymentsOn } from "../src/packages/payments";

/**
 * Fills a DEMO database with fictional doctors, patients and visits so there is
 * something to browse. It goes through the app's own server functions, so
 * consent, encryption and audit rules hold. Run it only against a database that
 * holds no real people: it refuses one that has any account outside the demo
 * e-mail domain. Every account it makes uses that domain.
 *
 *   DATABASE_URL=… PHONE_ENCRYPTION_KEY=… DEMO_PASSWORD=… \
 *   DEMO_FLOOD_CONFIRM=this-is-a-demo-database npx tsx scripts/demo-flood.ts
 *
 * PHONE_ENCRYPTION_KEY must be the key of the app that will read the data. Nothing is
 * read from .env, so a forgotten value stops the run instead of using a local one.
 */
const DOMAIN = "demo.example.test";
const CONFIRM = "this-is-a-demo-database";
const DAY = 24 * 60 * 60_000;

const count = (name: string, fallback: number) => Number(process.env[name] ?? fallback);
const DOCTORS = count("DEMO_DOCTORS", 20);
const PENDING = 2; // doctors left waiting for the administrator
const PATIENTS = count("DEMO_PATIENTS", 100);
const COMPLETED = count("DEMO_VISITS", 300);
const UPCOMING = count("DEMO_UPCOMING", 30);
const CANCELLED = Math.floor(UPCOMING / 5); // of the upcoming ones

const SPECIALTIES = [
  "General Physician",
  "Dermatologist",
  "Gynecologist",
  "Pediatrician",
  "Cardiologist",
  "Dentist",
  "Neurologist",
  "Gastroenterologist",
];
const CITIES = [
  "Peshawar",
  "Peshawar",
  "Peshawar",
  "Peshawar",
  "Islamabad",
  "Islamabad",
  "Islamabad",
  "Lahore",
  "Lahore",
  "Lahore",
  "Karachi",
  "Karachi",
  "Karachi",
  "Rawalpindi",
  "Rawalpindi",
  "Mardan",
  "Mardan",
  "Abbottabad",
  "Quetta",
  "Multan",
];
const FEMALE = [
  "Ayesha",
  "Sana",
  "Hina",
  "Fatima",
  "Maryam",
  "Zainab",
  "Amna",
  "Noor",
  "Sidra",
  "Rabia",
  "Iqra",
  "Bushra",
  "Saima",
  "Farah",
  "Laiba",
  "Nimra",
  "Hira",
  "Kiran",
];
const MALE = [
  "Bilal",
  "Usman",
  "Hamza",
  "Imran",
  "Kashif",
  "Naveed",
  "Junaid",
  "Adnan",
  "Waqas",
  "Tariq",
  "Faisal",
  "Rizwan",
  "Zubair",
  "Asad",
  "Shahid",
  "Salman",
  "Danish",
  "Haris",
];
const LAST = [
  "Khan",
  "Ahmed",
  "Rehman",
  "Yousafzai",
  "Shah",
  "Malik",
  "Hussain",
  "Qureshi",
  "Afridi",
  "Khattak",
  "Siddiqui",
  "Baig",
  "Raza",
  "Javed",
  "Iqbal",
  "Bukhari",
  "Orakzai",
  "Tanoli",
];
const LANGUAGES = [
  "Urdu, English",
  "Pashto, Urdu, English",
  "Pashto, Urdu",
  "Urdu, English, Punjabi",
];
const LOCALES: StoredLocale[] = ["en", "ur", "roman_ur", "ps"];
// Mild complaints only: none should trigger the emergency rules.
const COMPLAINTS = [
  "a cough",
  "a headache",
  "a stomach ache",
  "a mild fever",
  "a sore throat",
  "back pain",
  "a skin rash",
  "knee pain",
  "an ear ache",
  "a toothache",
  "feeling tired",
  "a runny nose",
];
const MEDICINES = [
  { medicine: "Demo tablet", dose: "1 tablet" },
  { medicine: "Demo syrup", dose: "5 ml" },
  { medicine: "Demo ointment", dose: "thin layer" },
];
const DOCUMENT = Buffer.from("%PDF-1.4\n% fictional verification document\n").toString(
  "base64",
);

// A fixed seed, so two runs make the same people.
let seed = 2026;
function rand(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pick<T>(list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]!;
}
const between = (low: number, high: number) =>
  low + Math.floor(rand() * (high - low + 1));
const pad = (n: number, width: number) => String(n).padStart(width, "0");

interface Patient {
  id: string;
  locale: StoredLocale;
}

/** Two people wanting one time is expected; anything else is a real fault and stops the run. */
function skipClash(error: unknown) {
  if (
    error instanceof AppError &&
    ["slot_overlap", "patient_busy", "slot_taken"].includes(error.code)
  )
    return;
  throw error;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const payments = new FakePaymentProvider();

async function pay(patientId: string, appointmentId: string, now?: Date) {
  if (!paymentsOn()) return;
  const checkout = await startPayment(patientId, appointmentId, payments, now);
  await confirmPayment(patientId, checkout.reference, payments);
}

/** A patient's consented, submitted report. */
async function submittedReport(patient: Patient): Promise<string> {
  const draft = await startIntake(patient.id, {
    description: `I have ${pick(COMPLAINTS)} for ${between(1, 9)} days, it is ${between(1, 5)}/10. I am taking nothing new. No allergies. I have not seen a doctor.`,
    locale: patient.locale,
  });
  await saveReport(patient.id, draft.submissionId, {});
  return draft.submissionId;
}

function doctorsWords() {
  const item = rand() < 0.7 ? pick(MEDICINES) : null;
  return {
    notes:
      "Demo visit: the reported history was reviewed with the patient. (Fictional record.)",
    assessment: "Demo assessment. (Fictional.)",
    followUp: pick([
      "Return if not better.",
      "Follow up in one week.",
      "No follow-up needed.",
    ]),
    prescription: item
      ? [
          {
            ...item,
            frequency: pick(["once a day", "twice a day", "three times a day"]),
            duration: pick(["3 days", "5 days", "1 week"]),
          },
        ]
      : undefined,
  };
}

/** A finished visit in the past. The app's own clock rules are met by passing the time it would have been. */
async function pastVisit(patient: Patient, doctorId: string, startsAt: Date) {
  const before = (ms: number) => new Date(startsAt.getTime() - ms);
  const [slot] = await addSlots(
    doctorId,
    { startsAt, durationMinutes: 20 },
    before(4 * DAY),
  );
  const submissionId = await submittedReport(patient);
  const { id } = await bookAppointment(
    patient.id,
    { slotId: slot!.id, submissionId },
    before(2 * DAY),
  );
  await pay(patient.id, id, before(2 * DAY));
  await reviewReport(doctorId, id, {});
  await finishConsultation(
    doctorId,
    id,
    doctorsWords(),
    new Date(startsAt.getTime() + 25 * 60_000),
  );
}

async function main() {
  if (process.env.DEMO_FLOOD_CONFIRM !== CONFIRM) {
    fail(
      `Refusing to run. Set DEMO_FLOOD_CONFIRM=${CONFIRM} to confirm this database is a demo copy.`,
    );
  }
  if (!process.env.DATABASE_URL) fail("Set DATABASE_URL to the demo database.");
  if ((process.env.PHONE_ENCRYPTION_KEY ?? "").length < 32) {
    fail(
      "Set PHONE_ENCRYPTION_KEY (32+ characters) to the demo app's key. Data made with another key cannot be read.",
    );
  }
  const llm = process.env.LLM_PROVIDER ?? "fake";
  if (llm !== "fake")
    fail(
      `LLM_PROVIDER is "${llm}". Unset it or set it to fake, so the run makes no paid AI calls.`,
    );
  const password = process.env.DEMO_PASSWORD ?? "";
  if (password.length < 12)
    fail(
      "Set DEMO_PASSWORD to at least 12 characters. It becomes every demo account's password.",
    );
  const url = new URL(process.env.DATABASE_URL);
  console.log(`Target database: ${url.hostname}${url.pathname}`);

  const pool = getPool();
  const migrated = await pool.query(
    "select 1 from information_schema.columns where table_name = 'user_account' and column_name = 'email_index'",
  );
  if (migrated.rows.length === 0) {
    fail(
      "This database is not at migration 0015. Run npm run db:migrate on the demo database first.",
    );
  }
  const accounts = await db.select({ email: userAccount.email }).from(userAccount);
  if (accounts.some((row) => !row.email?.endsWith(`@${DOMAIN}`))) {
    fail(
      "This database has accounts outside the demo domain, so it may hold real people. Nothing was written.",
    );
  }
  if (accounts.length > 0) {
    console.log(
      "This database already has demo data. Use a fresh database to run again.",
    );
    return;
  }

  const { userId: adminId } = await createAdmin({
    fullName: "Demo Admin",
    email: `admin@${DOMAIN}`,
    password,
  });

  const approved: string[] = [];
  for (let i = 1; i <= DOCTORS; i += 1) {
    const female = i % 2 === 1;
    const specialty = SPECIALTIES[(i - 1) % SPECIALTIES.length]!;
    const { userId } = await registerDoctor({
      fullName: `Dr. ${pick(female ? FEMALE : MALE)} ${pick(LAST)}`,
      email: `doctor${pad(i, 2)}@${DOMAIN}`,
      password,
      locale: pick(LOCALES),
      specialty,
      city: CITIES[(i - 1) % CITIES.length]!,
      qualifications:
        specialty === "Dentist"
          ? "BDS"
          : pick(["MBBS", "MBBS, FCPS", "MBBS, MRCP", "MBBS, MD"]),
      registrationNumber: `DEMO-${pad(i, 4)}`,
      languages: pick(LANGUAGES),
      yearsExperience: between(2, 25),
      gender: female ? "female" : "male",
    });
    await addDoctorDocument(userId, {
      filename: "demo-licence.pdf",
      contentType: "application/pdf",
      data: DOCUMENT,
    });
    if (i > DOCTORS - PENDING) continue;
    await decideDoctor(adminId, userId, "approved");
    approved.push(userId);
  }
  console.log(`${DOCTORS} doctors made, ${approved.length} approved.`);

  const patients: Patient[] = [];
  for (let i = 1; i <= PATIENTS; i += 1) {
    const locale = LOCALES[(i - 1) % LOCALES.length]!;
    const { userId } = await registerPatient({
      fullName: `${pick(i % 2 === 0 ? FEMALE : MALE)} ${pick(LAST)}`,
      email: `patient${pad(i, 3)}@${DOMAIN}`,
      password,
      locale,
    });
    await grantConsent(userId, { locale });
    patients.push({ id: userId, locale });
  }
  // As in scripts/seed.ts: skip the e-mail code, so a demo sign-in takes one step.
  await pool.query(
    "update user_account set verified_at = now() where verified_at is null",
  );
  console.log(`${patients.length} patients made, each with consent.`);

  // Finished visits over the last 90 days, between 10:00 and 17:00 in Pakistan.
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  let done = 0;
  let failed = 0;
  while (done < COMPLETED && failed < COMPLETED) {
    const day = new Date(midnight.getTime() - between(2, 90) * DAY);
    const startsAt = new Date(
      day.getTime() + 5 * 60 * 60_000 + between(0, 20) * 20 * 60_000,
    );
    try {
      await pastVisit(pick(patients), pick(approved), startsAt);
      done += 1;
      if (done % 25 === 0) console.log(`${done} finished visits...`);
    } catch (error) {
      skipClash(error);
      failed += 1; // a clash of times: pick again
    }
  }
  console.log(`${done} finished visits made (${failed} clashes skipped).`);

  // Open slots for the next five days, then some booked ones.
  const tomorrow = new Date(midnight.getTime() + DAY + 5 * 60 * 60_000);
  for (const doctorId of approved) {
    for (let d = 0; d < 5; d += 1) {
      await addSlots(doctorId, {
        startsAt: new Date(tomorrow.getTime() + d * DAY),
        durationMinutes: 20,
        count: 8,
      });
    }
  }
  const booked: { patientId: string; id: string }[] = [];
  for (let i = 0; i < UPCOMING; i += 1) {
    try {
      const patient = pick(patients);
      const slots = await freeSlots(pick(approved));
      const slot = slots.length > 0 ? pick(slots) : null;
      if (!slot) continue;
      const { id } = await bookAppointment(patient.id, {
        slotId: slot.id,
        submissionId: await submittedReport(patient),
      });
      if (i % 4 !== 0) await pay(patient.id, id);
      booked.push({ patientId: patient.id, id });
    } catch (error) {
      skipClash(error); // the same patient twice at one time: skip it
    }
  }
  for (const visit of booked.slice(0, CANCELLED)) {
    await cancelAppointment({ id: visit.patientId, role: "patient" }, visit.id);
  }
  console.log(
    `${booked.length} upcoming visits made, ${Math.min(CANCELLED, booked.length)} cancelled.`,
  );

  const { rows } = await pool.query<{ status: string; n: string }>(
    "select status, count(*) as n from appointment group by status order by status",
  );
  console.log(
    "Visits by status:",
    rows.map((row) => `${row.status} ${row.n}`).join(", "),
  );
  console.log(
    `Sign in with admin@${DOMAIN}, doctor01@${DOMAIN} or patient001@${DOMAIN}. The password is DEMO_PASSWORD.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
