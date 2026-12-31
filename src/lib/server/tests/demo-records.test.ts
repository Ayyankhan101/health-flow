/** Four fictional patients whose health record shows what one looks like. */
import { and, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db, getPool } from "@/db/client";
import {
  appointment,
  availabilitySlot,
  doctorProfile,
  notification,
  symptomSubmission,
  userAccount,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { contactIndex } from "@/lib/crypto";
import { textsForEnglish } from "@/lib/english";
import {
  SPECIALTY_QUESTIONS,
  findUnsafeContent,
  hasUrduLetters,
} from "@/packages/clinical-protocol";
import { demoDatabaseUrl, makeDemoRecords } from "../../../../scripts/demo-records";
import { createAdmin, login } from "../accounts";
import { bookAppointment } from "../appointments";
import { healthRecord, patientHistory } from "../records";
import {
  PASSWORD,
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
} from "./fixtures";

const CONFIRM = "this-is-a-demo-database";
const EMAILS = ["en", "ur", "roman", "ps"].map(
  (name) => `record.${name}@demo.example.test`,
);
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** What the live demo has: an administrator, a doctor for each field, other patients. */
async function aDemoDatabase({ admin = true, fields = SPECIALTY_QUESTIONS.length } = {}) {
  await resetDatabase();
  if (admin) {
    await createAdmin({
      fullName: "Demo Admin",
      email: "admin@demo.example.test",
      password: PASSWORD,
    });
  }
  for (const [index, { specialty }] of SPECIALTY_QUESTIONS.slice(0, fields).entries()) {
    await anApprovedDoctor({ email: `doctor0${index + 1}@demo.example.test`, specialty });
  }
  // Another patient with a visit, and a time that is still open, at the family doctor.
  const patientId = await aPatient("Somebody Else");
  const submissionId = await aSubmittedReport(patientId);
  const doctorId = await doctor01();
  await bookAppointment(patientId, { slotId: (await aSlot(doctorId)).id, submissionId });
  await aSlot(doctorId, 30);
}

const ownAccounts = () =>
  db
    .select()
    .from(userAccount)
    .where(inArray(userAccount.emailIndex, EMAILS.map(contactIndex)))
    .orderBy(userAccount.locale);
const accountOf = async (email: string) =>
  (await ownAccounts()).find((row) => row.email === email)!;

async function doctor01() {
  const [row] = await db
    .select({ id: userAccount.id })
    .from(userAccount)
    .where(eq(userAccount.emailIndex, contactIndex("doctor01@demo.example.test")));
  return row!.id;
}

/** How many rows every table holds, apart from the log and the counters. */
async function rowCounts() {
  const { rows } = await getPool().query<Record<string, string>>(`
    select (select count(*) from user_account) as accounts,
      (select count(*) from availability_slot) as slots,
      (select count(*) from appointment) as visits,
      (select count(*) from symptom_submission) as intakes,
      (select count(*) from utterance) as words,
      (select count(*) from report_version) as versions,
      (select count(*) from consultation_note) as notes,
      (select count(*) from prescription) as prescriptions,
      (select count(*) from notification) as notices`);
  return rows[0];
}

/** Everything about the people who were there before. */
async function others() {
  const own = (await ownAccounts()).map((row) => row.id);
  return {
    accounts: await db
      .select()
      .from(userAccount)
      .where(own.length ? notInArray(userAccount.id, own) : undefined)
      .orderBy(userAccount.id),
    doctors: await db.select().from(doctorProfile).orderBy(doctorProfile.userId),
    intakes: await db
      .select()
      .from(symptomSubmission)
      .where(own.length ? notInArray(symptomSubmission.patientId, own) : undefined),
    // The times and notices of the doctors that do not belong to these four.
    times: await db
      .select()
      .from(availabilitySlot)
      .where(
        own.length
          ? sql`not exists (select 1 from appointment a
              where a.patient_id in ${own} and a.doctor_id = ${availabilitySlot.doctorId}
                and a.starts_at = ${availabilitySlot.startsAt})`
          : undefined,
      )
      .orderBy(availabilitySlot.id),
    notices: await db
      .select({ notice: notification })
      .from(notification)
      .leftJoin(appointment, eq(appointment.id, notification.appointmentId))
      .where(
        own.length
          ? and(
              notInArray(notification.userId, own),
              or(isNull(appointment.id), notInArray(appointment.patientId, own)),
            )
          : undefined,
      )
      .orderBy(notification.id),
  };
}

describe("on a demo database", () => {
  let before: Awaited<ReturnType<typeof others>>;
  let first: Awaited<ReturnType<typeof makeDemoRecords>>;

  beforeAll(async () => {
    await aDemoDatabase();
    before = await others();
    first = await makeDemoRecords(CONFIRM);
  }, 120_000);

  it("makes one patient for each language and changes nobody else", async () => {
    expect(first).toEqual({ made: EMAILS, kept: [] });
    expect((await ownAccounts()).map((row) => row.locale)).toEqual([
      "en",
      "ps",
      "roman_ur",
      "ur",
    ]);
    expect(await others()).toEqual(before);
  });

  it("lets a visitor sign in with the password of the demo accounts", async () => {
    for (const identifier of EMAILS) {
      const { user } = await login({ identifier, password: PASSWORD });
      expect(user.role).toBe("patient");
    }
  });

  it.each(EMAILS)("gives %s half a year of visits", async (email) => {
    const { id } = await accountOf(email);
    const record = await healthRecord(id);
    const status = (name: string) =>
      record.appointments.filter((entry) => entry.status === name);
    expect(status("completed").length).toBeGreaterThanOrEqual(4);
    expect(status("cancelled")).toHaveLength(1);
    expect(record.appointments).toHaveLength(status("completed").length + 2);

    const [coming] = status("confirmed");
    expect(coming!.startsAt.getTime()).toBeGreaterThan(Date.now() + 2 * DAY);
    expect(coming!.specialty).toBe("General Physician");
    expect(coming!).toMatchObject({ hasReport: true, reviewed: false });

    const joined = Date.now() - record.joinedAt.getTime();
    expect(joined).toBeGreaterThan(140 * DAY);
    expect(joined).toBeLessThan(200 * DAY);

    // Newest first: the one left open, then the one for the coming visit.
    expect(record.intakes.map((entry) => entry.status)).toEqual([
      "in_progress",
      ...Array(status("completed").length + 1).fill("submitted"),
    ]);
    expect(record.intakes[0]!.report).toBeNull();
  });

  it.each(EMAILS)("shows doctor01 the whole record of %s", async (email) => {
    const { id, locale } = await accountOf(email);
    const { records, shared } = await patientHistory(await doctor01(), id);
    expect(shared).toBe(true);
    expect(records.length).toBeGreaterThanOrEqual(4);
    expect(new Set(records.map((entry) => entry.specialty)).size).toBe(records.length);

    for (const entry of records) {
      const report = entry.report!;
      expect(report.locale).toBe(locale);
      expect(report.redFlag).toBeNull();

      // The five questions of that doctor's field, all answered and read in English.
      const five = SPECIALTY_QUESTIONS.find((set) => set.specialty === entry.specialty)!
        .questions.filter((question) => !question.retired)
        .map((question) => question.key as string);
      const lines = report.items.filter((item) => five.includes(item.slot));
      expect(lines.map((item) => item.status)).toEqual(Array(5).fill("provided"));
      for (const item of report.items.filter((line) => line.status === "provided")) {
        expect(hasUrduLetters(String(item.value))).toBe(false);
        if (locale !== "en") expect(item.value).not.toBe(item.quote);
        expect(findUnsafeContent(String(item.value))).toBeNull();
      }

      // The patient's own words, each with its English.
      expect(report.originalWords).toHaveLength(6);
      const untranslated = textsForEnglish(report).filter((text) => !entry.english[text]);
      expect(untranslated).toEqual([]);
      expect(Object.keys(entry.english).length > 0).toBe(locale !== "en");
      for (const text of [...report.originalWords, ...Object.values(entry.english)]) {
        expect(findUnsafeContent(text)).toBeNull();
      }

      expect(entry.note!.notes).toMatch(/fictional/i);
      expect(entry.note!.assessment).toBeTruthy();
      expect(entry.note!.followUp).toBeTruthy();
      expect(entry.prescription!.items.length).toBeGreaterThan(0);
    }

    // One line that the doctor corrected after talking to the patient.
    const corrected = records.flatMap((entry) =>
      entry.report!.items.filter((item) => item.by === "doctor"),
    );
    expect(corrected).toHaveLength(1);
  });

  it("raises no warning, also not in what is still open", async () => {
    const rows = await db
      .select({ ruleId: symptomSubmission.redFlagRuleId })
      .from(symptomSubmission);
    expect(rows.filter((row) => row.ruleId)).toEqual([]);
  });

  it("dates everything as the story tells it, and leaves the log alone", async () => {
    const own = (await ownAccounts()).map((row) => row.id);
    const { rows: outOfOrder } = await getPool().query(
      `select a.id from appointment a
         join user_account u on u.id = a.patient_id
         join consent_record c on c.patient_id = u.id
         join symptom_submission s on s.id = a.submission_id
         join consultation_note n on n.appointment_id = a.id
         join prescription p on p.appointment_id = a.id
       where u.id = any($1) and a.status = 'completed' and not (
         u.created_at < u.verified_at and u.verified_at < c.granted_at
         and c.granted_at < s.created_at and s.created_at < s.submitted_at
         and s.submitted_at < a.created_at and a.created_at < a.reviewed_at
         and a.reviewed_at < a.completed_at and a.starts_at < a.completed_at
         and n.created_at = a.completed_at and p.created_at = a.completed_at)`,
      [own],
    );
    expect(outOfOrder).toEqual([]);

    // Nothing a person can see carries the hour the script ran.
    const { rows: today } = await getPool().query(
      `with own as (select id from appointment where patient_id = any($1)),
         mine as (select id from symptom_submission where patient_id = any($1)),
         stamps as (
           select 'account' as what, created_at as at from user_account where id = any($1)
           union all select 'intake', created_at from symptom_submission where id in (select id from mine)
           union all select 'intake change', updated_at from symptom_submission where id in (select id from mine)
           union all select 'words', created_at from utterance where submission_id in (select id from mine)
           union all select 'report', created_at from report_version where submission_id in (select id from mine)
           union all select 'visit', created_at from appointment where id in (select id from own)
           union all select 'visit change', updated_at from appointment where id in (select id from own)
           union all select 'notice', created_at from notification where appointment_id in (select id from own)
           union all select 'open time', s.created_at from availability_slot s
             join appointment a on a.doctor_id = s.doctor_id and a.starts_at = s.starts_at
             where a.id in (select id from own))
       select what from stamps where at > now() - interval '1 hour'`,
      [own],
    );
    expect(today).toEqual([]);
    const { rows: unread } = await getPool().query(
      `select 1 from notification n join appointment a on a.id = n.appointment_id
       where n.read_at is null and a.patient_id = any($1)`,
      [own],
    );
    expect(unread).toEqual([]);

    const { rows: log } = await getPool().query(
      "select 1 from audit_event where created_at < now() - interval '1 hour'",
    );
    expect(log).toEqual([]);
  });

  it("adds nothing the second time", async () => {
    const counts = await rowCounts();
    expect(await makeDemoRecords(CONFIRM)).toEqual({ made: [], kept: EMAILS });
    expect(await rowCounts()).toEqual(counts);
  });

  it("makes a half-made patient again and leaves the finished ones", async () => {
    const counts = await rowCounts();
    const [broken, ...finished] = await Promise.all(EMAILS.map(accountOf));
    // As if the run had stopped before its last step, which sets the joining date.
    await db
      .update(userAccount)
      .set({ createdAt: new Date() })
      .where(eq(userAccount.id, broken!.id));

    expect(await makeDemoRecords(CONFIRM)).toEqual({
      made: [EMAILS[0]],
      kept: EMAILS.slice(1),
    });
    const after = await Promise.all(EMAILS.map(accountOf));
    expect(after[0]!.id).not.toBe(broken!.id);
    expect(after.slice(1)).toEqual(finished);
    expect((await rowCounts())!.visits).toBe(counts!.visits);
    expect((await rowCounts())!.slots).toBe(counts!.slots);
    expect(await others()).toEqual(before);
  }, 60_000);
});

describe("refuses and writes nothing", () => {
  const nothingMade = async () => {
    expect(await ownAccounts()).toEqual([]);
    const visits = await db
      .select({ id: symptomSubmission.id })
      .from(symptomSubmission)
      .where(and(eq(symptomSubmission.status, "in_progress")));
    expect(visits).toEqual([]);
  };

  it("unless the settings say that this is the demo", () => {
    const demo = {
      DATA_MODE: "demo",
      DEMO_DATABASE_URL: "postgres://demo",
      DEMO_PHONE_ENCRYPTION_KEY: "k",
      DEMO_SESSION_SECRET: "s",
    };
    expect(demoDatabaseUrl(demo)).toBe("postgres://demo");
    for (const DATA_MODE of [undefined, "real"]) {
      expect(() =>
        demoDatabaseUrl({ ...demo, DATA_MODE, DATABASE_URL: "postgres://real" }),
      ).toThrow("DATA_MODE=demo");
    }
  });

  it("when somebody who is not a patient holds one of the addresses", async () => {
    await aDemoDatabase();
    const id = await anApprovedDoctor({ email: EMAILS[0] });
    const before = await others();
    await expect(makeDemoRecords(CONFIRM)).rejects.toThrow("not a patient");
    expect(await others()).toEqual(before);
    const [row] = await ownAccounts();
    expect(row!.id).toBe(id);
    expect((await login({ identifier: EMAILS[0]!, password: PASSWORD })).user.id).toBe(
      id,
    );
  });

  it("without the confirmation word", async () => {
    await aDemoDatabase();
    await expect(makeDemoRecords(undefined)).rejects.toThrow("DEMO_RECORDS_CONFIRM");
    await nothingMade();
  });

  it("on a database without the demo administrator", async () => {
    await aDemoDatabase({ admin: false });
    await expect(makeDemoRecords(CONFIRM)).rejects.toThrow("demo administrator");
    await nothingMade();
  });

  it("when a doctor of the story is missing", async () => {
    await aDemoDatabase({ fields: 3 });
    await expect(makeDemoRecords(CONFIRM)).rejects.toThrow("approved demo");
    await nothingMade();
  });
});

describe("where patients pay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("makes the same story, with every visit in it paid", async () => {
    await aDemoDatabase();
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    expect((await makeDemoRecords(CONFIRM)).made).toEqual(EMAILS);
    const visits = await db
      .select({ status: appointment.status, paidAt: appointment.paidAt })
      .from(appointment)
      .innerJoin(userAccount, eq(userAccount.id, appointment.patientId))
      .where(inArray(userAccount.emailIndex, EMAILS.map(contactIndex)));
    const kept = visits.filter((visit) => visit.status !== "cancelled");
    expect(kept.length).toBeGreaterThan(EMAILS.length * 4);
    expect(kept.filter((visit) => visit.paidAt === null)).toEqual([]);
  }, 120_000);
});
