import { eq } from "drizzle-orm";
import { onTestFinished, vi } from "vitest";
import { db, getPool } from "@/db/client";
import { userAccount } from "@/db/schema";
import { createAdmin, registerDoctor, registerPatient } from "../accounts";
import { decideDoctor } from "../admin";
import { attachReport } from "../appointments";
import { grantConsent } from "../consent";
import { addDoctorDocument, addSlots } from "../doctors";
import { startIntake } from "../intake";
import { confirmPayment, startPayment } from "../payment";
import { saveReport } from "../reports";
import { FakePaymentProvider } from "@/packages/payments";

export const PASSWORD = "test-password-123";

/** A tiny but real PDF header, so the content check accepts it. */
export const PDF_BASE64 = Buffer.from("%PDF-1.4\n% test document\n").toString("base64");

/**
 * Holds the time still until the test ends. Tries are counted per minute, quarter of an
 * hour or day, so a test that counts them fails when its run crosses into the next one.
 */
export function stopTheClock() {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

let counter = 0;
const next = () => (counter += 1);

export async function aPatient(fullName = "Test Patient") {
  const n = next();
  const { userId } = await registerPatient({
    fullName,
    email: `patient${n}@example.test`,
    password: PASSWORD,
    locale: "en",
  });
  await db
    .update(userAccount)
    .set({ verifiedAt: new Date() })
    .where(eq(userAccount.id, userId));
  return userId;
}

export async function anAdmin() {
  const n = next();
  const { userId } = await createAdmin({
    fullName: "Test Admin",
    email: `admin${n}@example.test`,
    password: PASSWORD,
  });
  return userId;
}

export async function aPendingDoctor(
  overrides: Partial<Parameters<typeof registerDoctor>[0]> = {},
) {
  const n = next();
  const { userId } = await registerDoctor({
    fullName: `Dr Test ${n}`,
    email: `doctor${n}@example.test`,
    password: PASSWORD,
    locale: "en",
    specialty: "General Physician",
    city: "Peshawar",
    qualifications: "MBBS",
    registrationNumber: `TEST-${n}`,
    languages: "Pashto, Urdu, English",
    yearsExperience: 5,
    gender: "female",
    ...overrides,
  });
  return userId;
}

export async function anApprovedDoctor(
  overrides: Partial<Parameters<typeof registerDoctor>[0]> = {},
) {
  const doctorId = await aPendingDoctor(overrides);
  await addDoctorDocument(doctorId, {
    filename: "certificate.pdf",
    contentType: "application/pdf",
    data: PDF_BASE64,
  });
  await decideDoctor(await anAdmin(), doctorId, "approved");
  return doctorId;
}

export const hoursFromNow = (hours: number) => {
  const at = new Date(Date.now() + hours * 60 * 60 * 1000);
  at.setUTCSeconds(0, 0);
  return at;
};

/** Opens one availability slot and returns its id. */
export async function aSlot(doctorId: string, hours = 24) {
  const [slot] = await addSlots(doctorId, {
    startsAt: hoursFromNow(hours),
    durationMinutes: 30,
  });
  return slot!;
}

const COUGH =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

/** A patient who has consented and submitted a short, complete report. */
export async function aSubmittedReport(patientId: string, description = COUGH) {
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, { description, locale: "en" });
  await saveReport(patientId, draft.submissionId, {});
  return draft.submissionId;
}

/** The patient describes the problem after booking and sends it to that visit. */
export async function describeFor(
  patientId: string,
  appointmentId: string,
  description?: string,
) {
  const submissionId = await aSubmittedReport(patientId, description);
  await attachReport(patientId, appointmentId, submissionId);
  return submissionId;
}

/**
 * Starts two saves so that both are in flight at once: the audit lock is held, so
 * the first stops just before committing while the second starts.
 */
export async function overlapping(
  first: () => Promise<unknown>,
  second: () => Promise<unknown>,
) {
  const gate = await getPool().connect();
  const pause = () => new Promise((resolve) => setTimeout(resolve, 300));
  try {
    await gate.query("begin");
    await gate.query("select pg_advisory_xact_lock(918273645)");
    const a = first();
    a.catch(() => {});
    await pause();
    const b = second();
    b.catch(() => {});
    await pause();
    await gate.query("commit");
    return await Promise.allSettled([a, b]);
  } finally {
    gate.release();
  }
}

/** Starts each piece of work while a lock is held that all of them need, then lets go. */
export async function stoppedAt(
  lock: string,
  id: string,
  works: (() => Promise<unknown>)[],
) {
  const gate = await getPool().connect();
  try {
    await gate.query("begin");
    await gate.query(lock, [id]);
    const running: Promise<unknown>[] = [];
    for (const work of works) {
      const one = work();
      one.catch(() => {});
      running.push(one);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    await gate.query("commit");
    return await Promise.allSettled(running);
  } finally {
    gate.release();
  }
}

/** The patient pays for a visit, so the doctor can open it. */
export async function payFor(patientId: string, appointmentId: string) {
  const provider = new FakePaymentProvider();
  const checkout = await startPayment(patientId, appointmentId, provider);
  await confirmPayment(patientId, checkout.reference, provider);
}
