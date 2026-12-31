import { pathToFileURL } from "node:url";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { db, getPool } from "../src/db/client";
import { dataConfig } from "../src/db/config";
import {
  appointment,
  availabilitySlot,
  consentRecord,
  consultationNote,
  doctorProfile,
  notification,
  payment,
  prescription,
  rateLimit,
  reportVersion,
  symptomSubmission,
  userAccount,
  utterance,
} from "../src/db/schema";
import { contactIndex } from "../src/lib/crypto";
import { registerPatient } from "../src/lib/server/accounts";
import { bookAppointment, cancelAppointment } from "../src/lib/server/appointments";
import { grantConsent } from "../src/lib/server/consent";
import { finishConsultation } from "../src/lib/server/consultation";
import { addSlots, freeSlots, type OpenSlot } from "../src/lib/server/doctors";
import { AppError } from "../src/lib/server/errors";
import { answerFollowUp, startIntake } from "../src/lib/server/intake";
import { payForVisit } from "../src/lib/server/payment";
import { updatePatientProfile } from "../src/lib/server/profile";
import { removePatientAccount } from "../src/lib/server/removal";
import { saveReport } from "../src/lib/server/reports";
import { reviewReport } from "../src/lib/server/review";
import type { SlotKey, SpecialtyName } from "../src/packages/clinical-protocol";
import type { EnglishTranslator, LlmProvider } from "../src/packages/llm";
import { FakePaymentProvider, paymentsOn } from "../src/packages/payments";
import { createToken, hashPassword } from "../src/packages/tenancy";
import { STORIES, type Story, type Telling, type Visit } from "./demo-stories";

/**
 * Adds four fictional patients with about half a year of visits to a DEMO database, so
 * there is a health record to show. It goes through the app's own server functions, so
 * consent, encryption and audit rules hold, and it makes no AI call: what the reader and
 * the translator would answer is written in demo-stories.ts.
 *
 *   DEMO_RECORDS_CONFIRM=this-is-a-demo-database npx tsx scripts/demo-records.ts
 *
 * It uses the demo database and the demo key of the app's own settings, and runs only
 * with DATA_MODE=demo. Nothing is read from .env, so a forgotten value stops the run. It writes only
 * to its own four accounts, and to the doctors it needs a time and a visit with. They
 * sign in with the password the demo doctors have.
 */
const DOMAIN = "demo.example.test";
const CONFIRM = "this-is-a-demo-database";
/** The doctor with a visit coming from each of them, who sees all four records until it ends. */
const FAMILY_DOCTOR = `doctor01@${DOMAIN}`;
const FICTIONAL = "(Fictional demo record.)";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const VISIT_MINUTES = 20;

const after = (at: Date, ms: number) => new Date(at.getTime() + ms);

/** A day before (or after) today, at a time on the clinic's clock, which is UTC+5. */
function clinicTime(daysAgo: number, at: string): Date {
  const [hour, minute] = at.split(":").map(Number);
  const day = new Date(Date.now() + 5 * HOUR);
  day.setUTCHours(hour!, minute!, 0, 0);
  return after(day, -daysAgo * DAY - 5 * HOUR);
}

/** Answers as the AI would, from the script. */
function readerOf(telling: Telling, slots: readonly SlotKey[]): LlmProvider {
  return {
    id: "demo-records",
    extract: async ({ question, utterance: said }) => {
      const lines = Object.entries(telling.lines) as [
        SlotKey,
        NonNullable<Telling["lines"][SlotKey]>,
      ][];
      const answer = telling.answers[slots.indexOf(question.slot)];
      return {
        intent: "answer",
        answered: true,
        updates:
          question.slot === "chief_complaint"
            ? lines.map(([slot, [value, quote]]) => ({ slot, value, quote }))
            : [{ slot: question.slot, value: answer![1], quote: said }],
      };
    },
  };
}

function translatorOf(telling: Telling): EnglishTranslator {
  const english = new Map([[telling.words, telling.english ?? null], ...telling.answers]);
  return {
    id: "demo-records",
    toEnglish: async ({ texts }) => texts.map((text) => english.get(text) ?? null),
  };
}

/** Goes through the questions as the patient would, up to the last answer in the story. */
async function tell(patientId: string, story: Story, telling: Telling) {
  // An intake asks the reader up to seven times, and the limit is for ten minutes.
  await db.delete(rateLimit).where(like(rateLimit.key, `%:${patientId}`));
  const asked: SlotKey[] = [];
  const reader = readerOf(telling, asked);
  let draft = await startIntake(
    patientId,
    { description: telling.words, locale: story.locale, specialty: telling.field },
    reader,
  );
  for (const [words] of telling.answers) {
    if (!draft.question) throw new Error(`${story.email}: a question was not asked.`);
    asked.push(draft.question.slot);
    draft = await answerFollowUp(patientId, draft.submissionId, { text: words }, reader);
  }
  return draft.submissionId;
}

async function send(patientId: string, story: Story, telling: Telling) {
  const submissionId = await tell(patientId, story, telling);
  await saveReport(patientId, submissionId, {}, translatorOf(telling));
  return submissionId;
}

/** Sets when the patient answered, and when they sent it if they did. */
async function dateIntake(submissionId: string, at: Date, reviewedAt?: Date) {
  const sentAt = after(at, 7 * MINUTE);
  const [row] = await db
    .update(symptomSubmission)
    .set({
      createdAt: at,
      updatedAt: sentAt,
      submittedAt: sql`case when ${symptomSubmission.submittedAt} is null then null else ${sentAt.toISOString()}::timestamptz end`,
    })
    .where(eq(symptomSubmission.id, submissionId))
    .returning({ submittedAt: symptomSubmission.submittedAt });
  if (!row) throw new Error("The intake to date is gone.");
  await db
    .update(utterance)
    .set({
      createdAt: sql`${at.toISOString()}::timestamptz + (${utterance.seq} - 1) * interval '45 seconds'`,
    })
    .where(eq(utterance.submissionId, submissionId));
  const versions = [
    ["ai", after(at, 5 * MINUTE)],
    ["patient", sentAt],
    ["doctor", reviewedAt ?? sentAt],
  ] as const;
  for (const [kind, createdAt] of versions) {
    await db
      .update(reportVersion)
      .set({ createdAt })
      .where(
        and(eq(reportVersion.submissionId, submissionId), eq(reportVersion.kind, kind)),
      );
  }
}

/** Sets when a visit was booked, paid, checked and closed, with all that hangs on it. */
async function dateVisit(
  id: string,
  { booked, reviewed, closed }: { booked: Date; reviewed?: Date; closed?: Date },
) {
  const paid = after(booked, 2 * MINUTE);
  const onlyIfSet = (column: typeof appointment.paidAt | typeof payment.settledAt) =>
    sql`case when ${column} is null then null else ${paid.toISOString()}::timestamptz end`;
  await db
    .update(appointment)
    .set({
      createdAt: booked,
      updatedAt: closed ?? booked,
      paidAt: onlyIfSet(appointment.paidAt),
      ...(reviewed && { reviewedAt: reviewed }),
    })
    .where(eq(appointment.id, id));
  await db
    .update(payment)
    .set({ createdAt: booked, settledAt: onlyIfSet(payment.settledAt) })
    .where(eq(payment.appointmentId, id));
  if (closed) {
    const createdAt = closed;
    for (const table of [consultationNote, prescription]) {
      await db.update(table).set({ createdAt }).where(eq(table.appointmentId, id));
    }
  }
  const atTheEnd = inArray(notification.kind, [
    "prescription_issued",
    "appointment_cancelled",
  ]);
  const noticed = sql`case when ${atTheEnd} then ${(closed ?? booked).toISOString()}::timestamptz else ${booked.toISOString()}::timestamptz end`;
  await db
    .update(notification)
    .set({ createdAt: noticed, readAt: noticed })
    .where(eq(notification.appointmentId, id));
}

/** Opens a time with the doctor, or the next one after it that is not taken. */
async function openTime(doctorId: string, wanted: Date): Promise<OpenSlot> {
  for (let step = 0; step < 15; step += 1) {
    const startsAt = after(wanted, step * VISIT_MINUTES * MINUTE);
    try {
      const [slot] = await addSlots(
        doctorId,
        { startsAt, durationMinutes: VISIT_MINUTES },
        after(startsAt, -DAY),
      );
      await db
        .update(availabilitySlot)
        .set({
          // Ten days before the visit, and for a coming one ten days ago.
          createdAt: after(new Date(Math.min(startsAt.getTime(), Date.now())), -10 * DAY),
        })
        .where(eq(availabilitySlot.id, slot!.id));
      return slot!;
    } catch (error) {
      if (!(error instanceof AppError && error.code === "slot_overlap")) throw error;
    }
  }
  throw new Error("A demo doctor has no free time on a day of the story.");
}

/** Patients pay for a visit where payment is on; the demo has no real one. */
async function pay(patientId: string, appointmentId: string, now?: Date) {
  if (paymentsOn())
    await payForVisit(patientId, appointmentId, new FakePaymentProvider(), now);
}

async function finishedVisit(
  patientId: string,
  story: Story,
  visit: Visit,
  doctorId: string,
) {
  const slot = await openTime(doctorId, clinicTime(visit.daysAgo, visit.at));
  const toldAt = after(slot.startsAt, -40 * HOUR);
  const booked = after(toldAt, 12 * MINUTE);
  const reviewed = after(slot.startsAt, -15 * MINUTE);
  const closed = after(slot.startsAt, 18 * MINUTE);

  const submissionId = await send(patientId, story, visit);
  const { id } = await bookAppointment(
    patientId,
    { slotId: slot.id, submissionId },
    booked,
  );
  await pay(patientId, id, booked);
  const { corrected } = visit;
  await reviewReport(
    doctorId,
    id,
    corrected ? { [corrected.slot]: corrected.value } : {},
    corrected ? { [corrected.slot]: corrected.reason } : {},
  );
  await finishConsultation(
    doctorId,
    id,
    {
      notes: `${visit.notes} ${FICTIONAL}`,
      assessment: visit.assessment,
      followUp: visit.followUp,
      prescription: visit.prescription,
    },
    closed,
  );
  await dateIntake(submissionId, toldAt, reviewed);
  await dateVisit(id, { booked, reviewed, closed });
}

async function cancelledVisit(
  patientId: string,
  { daysAgo, at }: Story["cancelled"],
  doctorId: string,
) {
  const slot = await openTime(doctorId, clinicTime(daysAgo, at));
  const booked = after(slot.startsAt, -4 * DAY);
  const closed = after(slot.startsAt, -DAY);
  const { id } = await bookAppointment(patientId, { slotId: slot.id }, booked);
  await cancelAppointment({ id: patientId, role: "patient" }, id, closed);
  await dateVisit(id, { booked, closed });
}

/** Booked yesterday, described and sent, and not yet checked by the doctor. */
async function comingVisit(patientId: string, story: Story, doctorId: string) {
  const wanted = clinicTime(-story.coming.inDays, "11:00");
  const distance = (slot: OpenSlot) =>
    Math.abs(slot.startsAt.getTime() - wanted.getTime());
  // One of the doctor's own open times if there is one near it, else a new one.
  const [near] = (await freeSlots(doctorId))
    .filter((slot) => distance(slot) < 4 * DAY)
    .sort((a, b) => distance(a) - distance(b));
  const slot = near ?? (await openTime(doctorId, wanted));
  const toldAt = after(new Date(), -20 * HOUR);
  const booked = after(toldAt, 12 * MINUTE);
  const submissionId = await send(patientId, story, story.coming);
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  await pay(patientId, id);
  await dateIntake(submissionId, toldAt);
  await dateVisit(id, { booked });
}

type Doctors = Map<SpecialtyName, string>;

/** An approved demo doctor for every field in the stories, before anything is written. */
async function doctorsFor(stories: readonly Story[]): Promise<Doctors> {
  const rows = await db
    .select({
      id: userAccount.id,
      email: userAccount.email,
      specialty: doctorProfile.specialty,
    })
    .from(doctorProfile)
    .innerJoin(userAccount, eq(userAccount.id, doctorProfile.userId))
    .where(and(eq(doctorProfile.status, "approved"), eq(userAccount.active, true)))
    .orderBy(doctorProfile.registrationNumber);
  const demo = rows.filter((row) => row.email?.endsWith(`@${DOMAIN}`));
  const found: Doctors = new Map();
  const fields = stories.flatMap((story) => [
    ...story.visits.map((visit) => visit.field),
    story.cancelled.field,
    story.coming.field,
  ]);
  for (const field of new Set(fields)) {
    const doctor = demo.find(
      (row) =>
        row.specialty === field &&
        (field !== "General Physician" || row.email === FAMILY_DOCTOR),
    );
    if (!doctor) {
      throw new Error(`There is no approved demo ${field}. Nothing was written.`);
    }
    found.set(field, doctor.id);
  }
  return found;
}

async function accountOf(email: string) {
  const [row] = await db
    .select()
    .from(userAccount)
    .where(eq(userAccount.emailIndex, contactIndex(email)));
  return row;
}

/**
 * The last step of a patient sets the day they joined back to before their first visit.
 * One who joined after it, or has no visit, was left half-made.
 */
async function isFinished(account: { id: string; createdAt: Date }) {
  const [first] = await db
    .select({ startsAt: appointment.startsAt })
    .from(appointment)
    .where(eq(appointment.patientId, account.id))
    .orderBy(appointment.startsAt)
    .limit(1);
  return first !== undefined && account.createdAt < first.startsAt;
}

/** Removes a half-made patient the way the app does, and the past times opened for them. */
async function removeHalfMade(patientId: string) {
  // The app tells a doctor about a coming visit that goes. Nobody has to know this one.
  await db
    .update(appointment)
    .set({ status: "cancelled" })
    .where(
      and(eq(appointment.patientId, patientId), eq(appointment.status, "confirmed")),
    );
  await db.delete(availabilitySlot).where(
    sql`${availabilitySlot.startsAt} < now() and exists (
      select 1 from appointment a where a.patient_id = ${patientId}
        and a.doctor_id = ${availabilitySlot.doctorId}
        and a.starts_at = ${availabilitySlot.startsAt})`,
  );
  const password = createToken();
  await db
    .update(userAccount)
    .set({ passwordHash: await hashPassword(password) })
    .where(eq(userAccount.id, patientId));
  await removePatientAccount(patientId, password);
}

async function makePatient(story: Story, doctors: Doctors, passwordHash: string) {
  const { userId } = await registerPatient({
    fullName: story.fullName,
    email: story.email,
    // Nobody can sign in until the last step.
    password: createToken(),
    locale: story.locale,
  });
  const [first] = story.visits;
  const joined = after(clinicTime(first!.daysAgo, first!.at), -5 * DAY);
  await db
    .update(userAccount)
    .set({ verifiedAt: after(joined, 2 * MINUTE) })
    .where(eq(userAccount.id, userId));
  await updatePatientProfile(userId, {
    fullName: story.fullName,
    dateOfBirth: story.dateOfBirth,
    gender: story.gender,
    knownConditions: story.knownConditions,
  });
  await grantConsent(userId, { locale: story.locale });
  await db
    .update(consentRecord)
    .set({ grantedAt: after(joined, 5 * MINUTE) })
    .where(eq(consentRecord.patientId, userId));

  for (const visit of story.visits) {
    await finishedVisit(userId, story, visit, doctors.get(visit.field)!);
  }
  await cancelledVisit(userId, story.cancelled, doctors.get(story.cancelled.field)!);
  await comingVisit(userId, story, doctors.get(story.coming.field)!);
  // Last, because starting an intake puts an open one aside.
  const open = await tell(userId, story, story.unfinished);
  await dateIntake(open, after(new Date(), -2 * HOUR));

  await db.delete(rateLimit).where(like(rateLimit.key, `%:${userId}`));
  await db
    .update(userAccount)
    .set({ createdAt: joined, passwordHash })
    .where(eq(userAccount.id, userId));
}

export async function makeDemoRecords(confirmation: string | undefined) {
  if (confirmation !== CONFIRM) {
    throw new Error(
      `Refusing to run. Set DEMO_RECORDS_CONFIRM=${CONFIRM} to confirm this database is a demo copy.`,
    );
  }
  const admin = await accountOf(`admin@${DOMAIN}`);
  if (admin?.role !== "admin") {
    throw new Error(
      "This database has no demo administrator, or the key is not its own. Nothing was written.",
    );
  }
  for (const { email } of STORIES) {
    const holder = await accountOf(email);
    if (holder && holder.role !== "patient") {
      throw new Error(`${email} is not a patient here. Nothing was written.`);
    }
  }
  const doctors = await doctorsFor(STORIES);
  const { passwordHash } = (await accountOf(FAMILY_DOCTOR))!;

  const made: string[] = [];
  const kept: string[] = [];
  for (const story of STORIES) {
    const account = await accountOf(story.email);
    if (account && (await isFinished(account))) {
      kept.push(story.email);
      continue;
    }
    if (account) await removeHalfMade(account.id);
    await makePatient(story, doctors, passwordHash);
    made.push(story.email);
  }
  return { made, kept };
}

/** The demo database of these settings. Real data has a database of its own. */
export function demoDatabaseUrl(env: Record<string, string | undefined> = process.env) {
  const { mode, databaseUrl } = dataConfig(env);
  if (mode !== "demo") {
    throw new Error(
      "Refusing to run without DATA_MODE=demo: this would be the real data.",
    );
  }
  return databaseUrl!;
}

async function main() {
  const { hostname, pathname } = new URL(demoDatabaseUrl());
  console.log(`Target database: ${hostname}${pathname}`);
  const { made, kept } = await makeDemoRecords(process.env.DEMO_RECORDS_CONFIRM);
  console.log(`Made: ${made.join(", ") || "none"}`);
  console.log(`Already there: ${kept.join(", ") || "none"}`);
  console.log("They sign in with the password of the demo doctors.");
}

// Only when started by itself: the test imports this file.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main()
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => getPool().end());
}
