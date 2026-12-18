import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { auditEvent, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  createAdmin,
  login,
  logout,
  registerDoctor,
  registerPatient,
  sessionUser,
} from "../accounts";
import { activeConsent, grantConsent, withdrawConsent } from "../consent";

const PASSWORD = "test-password-123";
const MINUTE = 60 * 1000;

const patientInput = {
  fullName: "Test Patient",
  email: "patient@example.test",
  password: PASSWORD,
  locale: "en" as const,
};

const doctorInput = {
  fullName: "Dr Test",
  email: "doctor@example.test",
  password: PASSWORD,
  locale: "en" as const,
  specialty: "General Physician",
  city: "Peshawar",
  qualifications: "MBBS",
  registrationNumber: "TEST-0001",
  languages: "Pashto, Urdu, English",
  yearsExperience: 5,
  gender: "female" as const,
};

beforeEach(async () => {
  await resetDatabase();
});

describe("registration", () => {
  it("creates a patient who can sign in with the e-mail in any case", async () => {
    await registerPatient(patientInput);
    const result = await login({
      identifier: " Patient@Example.TEST ",
      password: PASSWORD,
    });
    expect(result.user.role).toBe("patient");
    expect(result.user.fullName).toBe("Test Patient");
  });

  it("accepts a mobile number instead of an e-mail", async () => {
    await registerPatient({ ...patientInput, email: "", mobile: "0300 1234567" });
    const result = await login({ identifier: "+92 300 1234567", password: PASSWORD });
    expect(result.user.role).toBe("patient");
  });

  it("never stores the password itself", async () => {
    await registerPatient(patientInput);
    const [row] = await db.select().from(userAccount);
    expect(row!.passwordHash).not.toContain(PASSWORD);
  });

  it("rejects a duplicate e-mail or mobile with a clear code", async () => {
    await registerPatient({ ...patientInput, mobile: "03001234567" });
    await expect(registerPatient(patientInput)).rejects.toMatchObject({
      code: "duplicate_account",
    });
    await expect(
      registerPatient({ ...patientInput, email: "", mobile: "+923001234567" }),
    ).rejects.toMatchObject({ code: "duplicate_account" });
  });

  it("requires a name, a contact and a long enough password", async () => {
    await expect(
      registerPatient({ ...patientInput, fullName: " " }),
    ).rejects.toMatchObject({
      code: "invalid_name",
    });
    await expect(registerPatient({ ...patientInput, email: "" })).rejects.toMatchObject({
      code: "contact_required",
    });
    await expect(
      registerPatient({ ...patientInput, password: "short" }),
    ).rejects.toMatchObject({
      code: "weak_password",
    });
  });

  it("starts a doctor as pending verification", async () => {
    await registerDoctor(doctorInput);
    const result = await login({ identifier: doctorInput.email, password: PASSWORD });
    expect(result.user.role).toBe("doctor");
    expect(result.user.verification).toBe("pending");
  });

  it("rejects a registration number that is already in use", async () => {
    await registerDoctor(doctorInput);
    await expect(
      registerDoctor({ ...doctorInput, email: "other@example.test" }),
    ).rejects.toMatchObject({ code: "duplicate_registration_number" });
    // The failed attempt left no half-made account behind.
    await expect(
      login({ identifier: "other@example.test", password: PASSWORD }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
  });
});

describe("sign-in and sessions", () => {
  it("gives the same answer for a wrong password and an unknown account", async () => {
    await registerPatient(patientInput);
    await expect(
      login({ identifier: patientInput.email, password: "wrong-password-1" }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    await expect(
      login({ identifier: "nobody@example.test", password: PASSWORD }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
  });

  it("refuses a deactivated account", async () => {
    await registerPatient(patientInput);
    await db.update(userAccount).set({ active: false });
    await expect(
      login({ identifier: patientInput.email, password: PASSWORD }),
    ).rejects.toMatchObject({ code: "account_disabled" });
  });

  it("keeps a busy session alive and ends an idle one after 30 minutes", async () => {
    await registerPatient(patientInput);
    const start = new Date();
    const { token } = await login(
      { identifier: patientInput.email, password: PASSWORD },
      start,
    );
    const at = (minutes: number) => new Date(start.getTime() + minutes * MINUTE);

    expect(await sessionUser(token, at(20))).not.toBeNull();
    expect(await sessionUser(token, at(45))).not.toBeNull();
    expect(await sessionUser(token, at(76))).toBeNull();
  });

  it("ends the session on logout and on deactivation", async () => {
    await registerPatient(patientInput);
    const first = await login({ identifier: patientInput.email, password: PASSWORD });
    await logout(first.token);
    expect(await sessionUser(first.token)).toBeNull();

    const second = await login({ identifier: patientInput.email, password: PASSWORD });
    await db.update(userAccount).set({ active: false });
    expect(await sessionUser(second.token)).toBeNull();
  });

  it("creates an admin that signs in like anyone else", async () => {
    await createAdmin({
      fullName: "Admin",
      email: "admin@example.test",
      password: PASSWORD,
    });
    const result = await login({ identifier: "admin@example.test", password: PASSWORD });
    expect(result.user.role).toBe("admin");
  });

  it("audits sign-ins without recording what was typed", async () => {
    await registerPatient(patientInput);
    await expect(
      login({ identifier: patientInput.email, password: "wrong-password-1" }),
    ).rejects.toThrow();
    const events = await db.select().from(auditEvent);
    expect(events.map((event) => event.action)).toContain("auth.login_failed");
    expect(JSON.stringify(events)).not.toContain("wrong-password-1");
    expect(JSON.stringify(events)).not.toContain(patientInput.email);
  });
});

describe("consent", () => {
  it("is recorded once with its version, and can be withdrawn and given again", async () => {
    const { userId } = await registerPatient(patientInput);
    expect(await activeConsent(userId)).toBeNull();

    const first = await grantConsent(userId, { locale: "ur" });
    const again = await grantConsent(userId, { locale: "ur" });
    expect(again.id).toBe(first.id);
    expect(first.consentVersion).toBe("mvp-2026-12-17");
    expect(first.grantedAt).toBeInstanceOf(Date);

    await withdrawConsent(userId);
    expect(await activeConsent(userId)).toBeNull();

    const renewed = await grantConsent(userId, { locale: "en" });
    expect(renewed.id).not.toBe(first.id);
  });
});
