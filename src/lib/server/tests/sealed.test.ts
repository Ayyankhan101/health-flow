/**
 * What is encrypted at rest. The raw rows are read with plain SQL on purpose: the
 * schema opens sealed columns, so a query through it would not show what is stored.
 */
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPool } from "@/db/client";
import { resetDatabase } from "@/db/testing";
import { createAdmin, login, registerPatient } from "../accounts";
import { listPatients } from "../admin";
import { grantConsent } from "../consent";
import { listDoctors } from "../doctors";
import { startIntake } from "../intake";
import { getPatientProfile, updatePatientProfile } from "../profile";
import { sealExisting } from "../seal-existing";
import { PASSWORD, aPatient, anApprovedDoctor } from "./fixtures";

const PERSON = {
  fullName: "Zarmina Quraishi",
  email: "zarmina@example.test",
  mobile: "0300 1234567",
};
const DETAILS = { dateOfBirth: "1990-05-04", gender: "female" };
const STORED_MOBILE = "+923001234567";

const register = (changes: Partial<typeof PERSON> = {}) =>
  registerPatient({ ...PERSON, ...changes, password: PASSWORD, locale: "en" });

/** Every row of every table, as the database holds it. */
async function everythingStored(): Promise<string> {
  const { rows: tables } = await getPool().query<{ name: string }>(
    "select tablename as name from pg_tables where schemaname = 'public'",
  );
  const dumps = await Promise.all(
    tables.map(({ name }) => getPool().query(`select * from public."${name}"`)),
  );
  return JSON.stringify(dumps.map((dump) => dump.rows));
}

/** The person as a release before sealing stored them. */
async function storedInPlain(userId: string) {
  await getPool().query(
    `update user_account set full_name = $2, email = $3, mobile = $4,
       email_index = null, mobile_index = null where id = $1`,
    [userId, PERSON.fullName, PERSON.email, STORED_MOBILE],
  );
  await getPool().query(
    `insert into patient_profile (user_id, date_of_birth, gender) values ($1, $2, $3)
     on conflict (user_id) do update set date_of_birth = $2, gender = $3`,
    [userId, DETAILS.dateOfBirth, DETAILS.gender],
  );
}

beforeEach(async () => {
  await resetDatabase();
});

describe("a patient's stored details", () => {
  it("are unreadable in the database and readable in the app", async () => {
    const { userId } = await register();
    await updatePatientProfile(userId, {
      ...PERSON,
      ...DETAILS,
      knownConditions: "Asthma",
    });
    await grantConsent(userId, { locale: "en" });
    const draft = await startIntake(userId, {
      description: "I have crushing chest pain and I cannot breathe",
      locale: "en",
    });
    expect(draft.redFlag).not.toBeNull();

    const stored = await everythingStored();
    for (const secret of [
      "Zarmina",
      "zarmina@example.test",
      STORED_MOBILE,
      "3001234567",
      DETAILS.dateOfBirth,
      "Asthma",
      "crushing",
      draft.redFlag!.ruleId,
    ]) {
      expect(stored, secret).not.toContain(secret);
    }
    const { rows } = await getPool().query("select gender from patient_profile");
    expect(rows[0].gender).toMatch(/^v1:/);

    expect(await getPatientProfile(userId)).toEqual({
      fullName: PERSON.fullName,
      email: PERSON.email,
      mobile: STORED_MOBILE,
      ...DETAILS,
      knownConditions: "Asthma",
    });
  });

  it("do not give a short value away by the length of what is stored", async () => {
    const { userId } = await register();
    const lengths = new Set<number>();
    for (const gender of ["male", "female", "other", "undisclosed"]) {
      await updatePatientProfile(userId, { ...PERSON, gender });
      expect((await getPatientProfile(userId)).gender).toBe(gender);
      const { rows } = await getPool().query("select gender from patient_profile");
      lengths.add(rows[0].gender.length);
    }
    expect(lengths.size).toBe(1);
  });

  it("still sign the person in by e-mail and by mobile", async () => {
    await register();
    for (const identifier of [" Zarmina@Example.TEST ", "0300-1234567"]) {
      const { user } = await login({ identifier, password: PASSWORD });
      expect(user.fullName, identifier).toBe(PERSON.fullName);
    }
  });

  it("cannot be registered twice, whatever the role", async () => {
    await register();
    const refused = { code: "duplicate_account" };
    await expect(register({ mobile: "" })).rejects.toMatchObject(refused);
    await expect(register({ email: "" })).rejects.toMatchObject(refused);
    await expect(
      createAdmin({ fullName: "Admin", email: PERSON.email, password: PASSWORD }),
    ).rejects.toMatchObject(refused);
    const other = await aPatient();
    await expect(updatePatientProfile(other, PERSON)).rejects.toMatchObject(refused);
  });

  it("let the person keep, change and drop a contact", async () => {
    const { userId } = await register();
    await updatePatientProfile(userId, PERSON);
    await updatePatientProfile(userId, {
      ...PERSON,
      email: "new@example.test",
      mobile: "",
    });
    await login({ identifier: "new@example.test", password: PASSWORD });
    for (const identifier of [PERSON.email, PERSON.mobile]) {
      await expect(login({ identifier, password: PASSWORD })).rejects.toMatchObject({
        code: "invalid_credentials",
      });
    }
    await register();
  });
});

describe("a doctor", () => {
  it("keeps a searchable public name and sealed contact details", async () => {
    await anApprovedDoctor({ fullName: "Dr Gulalai", email: "gulalai@example.test" });
    expect((await listDoctors({ q: "gulal" })).map((card) => card.name)).toEqual([
      "Dr Gulalai",
    ]);
    expect(await everythingStored()).not.toContain("gulalai@example.test");
  });

  it("cannot take a name that reads as a sealed value", async () => {
    await expect(
      anApprovedDoctor({ fullName: `v1:${"a".repeat(16)}:${"b".repeat(22)}:cc` }),
    ).rejects.toMatchObject({ code: "invalid_name" });
  });
});

describe("rows an earlier release stored in plain text", () => {
  it("still read, sign in and block a duplicate", async () => {
    const userId = await aPatient();
    await storedInPlain(userId);
    expect(await getPatientProfile(userId)).toMatchObject({
      fullName: PERSON.fullName,
      email: PERSON.email,
      mobile: STORED_MOBILE,
      ...DETAILS,
    });
    expect((await listPatients())[0]!.name).toBe(PERSON.fullName);
    for (const identifier of [PERSON.email, PERSON.mobile]) {
      const { user } = await login({ identifier, password: PASSWORD });
      expect(user.id).toBe(userId);
    }
    await expect(register({ mobile: "" })).rejects.toMatchObject({
      code: "duplicate_account",
    });
  });

  it("are sealed by one run, and a second run finds nothing to do", async () => {
    const userId = await aPatient();
    await storedInPlain(userId);
    const doctorId = await anApprovedDoctor({ fullName: "Dr Plain" });
    await getPool().query(
      "update user_account set email = 'dr@example.test', email_index = null where id = $1",
      [doctorId],
    );
    await grantConsent(userId, { locale: "en" });
    await startIntake(userId, { description: "a cough", locale: "en" });
    await getPool().query(
      "update symptom_submission set red_flag_rule_id = 'chest_pain'",
    );
    await getPool().query(
      `insert into appointment (id, patient_id, doctor_id, starts_at, duration_minutes)
       values ('00000000-0000-4000-8000-000000000001', $1, $2, now(), 30)`,
      [userId, doctorId],
    );
    await getPool().query(
      `insert into call_signal (appointment_id, sender_id, kind, payload)
       values ('00000000-0000-4000-8000-000000000001', $1, 'ice', '{"ip":"203.0.113.9"}')`,
      [userId],
    );

    // A trial run counts the same rows and changes none of them.
    const before = await everythingStored();
    expect(await sealExisting({ dryRun: true })).toMatchObject({ accounts: 2 });
    expect(await everythingStored()).toBe(before);

    expect(await sealExisting()).toEqual({
      accounts: 2,
      profiles: 1,
      submissions: 1,
      signals: 1,
    });
    const stored = await everythingStored();
    for (const secret of [
      PERSON.fullName,
      PERSON.email,
      STORED_MOBILE,
      DETAILS.dateOfBirth,
      "dr@example.test",
      "chest_pain",
      "203.0.113.9",
    ]) {
      expect(stored, secret).not.toContain(secret);
    }
    expect(stored).toContain("Dr Plain");
    expect(await getPatientProfile(userId)).toMatchObject({
      fullName: PERSON.fullName,
      ...DETAILS,
    });
    await login({ identifier: PERSON.mobile, password: PASSWORD });
    await login({ identifier: "dr@example.test", password: PASSWORD });

    expect(await sealExisting()).toEqual({
      accounts: 0,
      profiles: 0,
      submissions: 0,
      signals: 0,
    });
  });

  it("are left alone when the key is not the one this database was written with", async () => {
    const userId = await aPatient();
    await grantConsent(userId, { locale: "en" });
    await startIntake(userId, { description: "a cough", locale: "en" });
    await storedInPlain(userId);
    const before = await everythingStored();
    vi.stubEnv("PHONE_ENCRYPTION_KEY", "another-key-that-is-long-enough-to-pass");
    await expect(sealExisting()).rejects.toThrow(/PHONE_ENCRYPTION_KEY/);
    vi.unstubAllEnvs();
    expect(await everythingStored()).toBe(before);
  });
});

describe("queries on sealed columns", () => {
  it("never compare, search or sort by the column, which would quietly find nothing", () => {
    const sealed =
      /\b(?:eq|ne|inArray|like|ilike|gt|lt|asc|desc)\(\s*(?:(?:userAccount|patient|doctor)\.(?:email|mobile)|patientProfile\.(?:dateOfBirth|gender)|symptomSubmission\.redFlagRuleId)\b/;
    const guilty = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes("tests"))
      .filter((file) => sealed.test(readFileSync(`src/${file}`, "utf8")));
    expect(guilty).toEqual([]);
  });
});
