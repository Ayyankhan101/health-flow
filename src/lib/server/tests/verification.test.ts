import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { login, registerPatient, sessionUser } from "../accounts";
import { bookAppointment } from "../appointments";
import { grantConsent } from "../consent";
import { updatePatientProfile } from "../profile";
import { addPatientFile } from "../files";
import { startIntake } from "../intake";
import { confirmVerification, issueVerification, verificationOn } from "../verification";
import { aSlot, anApprovedDoctor, PASSWORD, PDF_BASE64, stopTheClock } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("VERIFICATION_DELIVERY", "screen");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function anUnverifiedPatient() {
  const { userId } = await registerPatient({
    fullName: "New Patient",
    email: "new@example.test",
    password: PASSWORD,
    locale: "en",
  });
  return userId;
}

const verifiedAt = async (userId: string) =>
  (await db.select().from(userAccount).where(eq(userAccount.id, userId)))[0]!.verifiedAt;

describe("verifying a contact", () => {
  it("leaves a new patient unverified", async () => {
    const patientId = await anUnverifiedPatient();
    expect(await verifiedAt(patientId)).toBeNull();
  });

  it("verifies with the code that was issued", async () => {
    const patientId = await anUnverifiedPatient();
    const { code } = await issueVerification(patientId);
    expect(code).toMatch(/^\d{6}$/);
    await confirmVerification(patientId, code!);
    expect(await verifiedAt(patientId)).not.toBeNull();
  });

  it("refuses a wrong code", async () => {
    const patientId = await anUnverifiedPatient();
    await issueVerification(patientId);
    await expect(confirmVerification(patientId, "abcdef")).rejects.toMatchObject({
      code: "invalid_code",
    });
    expect(await verifiedAt(patientId)).toBeNull();
  });

  it("locks the code after five wrong tries, even for the right code", async () => {
    const patientId = await anUnverifiedPatient();
    const { code } = await issueVerification(patientId);
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i += 1) {
      await expect(confirmVerification(patientId, wrong)).rejects.toMatchObject({
        code: "invalid_code",
      });
    }
    await expect(confirmVerification(patientId, code!)).rejects.toMatchObject({
      code: "too_many_attempts",
    });
  });

  it("refuses an expired code", async () => {
    const patientId = await anUnverifiedPatient();
    const now = new Date();
    const { code } = await issueVerification(patientId, now);
    await expect(
      confirmVerification(patientId, code!, new Date(now.getTime() + 16 * 60_000)),
    ).rejects.toMatchObject({ code: "code_expired" });
  });

  it("makes a new code replace the old one", async () => {
    const patientId = await anUnverifiedPatient();
    const first = await issueVerification(patientId);
    const second = await issueVerification(patientId);
    if (first.code !== second.code) {
      await expect(confirmVerification(patientId, first.code!)).rejects.toMatchObject({
        code: "invalid_code",
      });
    }
    await confirmVerification(patientId, second.code!);
    expect(await verifiedAt(patientId)).not.toBeNull();
  });

  it("uses a code once", async () => {
    const patientId = await anUnverifiedPatient();
    const { code } = await issueVerification(patientId);
    await confirmVerification(patientId, code!);
    await expect(confirmVerification(patientId, code!)).rejects.toMatchObject({
      code: "already_verified",
    });
  });

  it("limits how many codes can be requested", async () => {
    stopTheClock();
    const patientId = await anUnverifiedPatient();
    for (let i = 0; i < 5; i += 1) await issueVerification(patientId);
    await expect(issueVerification(patientId)).rejects.toMatchObject({
      code: "rate_limited_later",
    });
  });
});

describe("what an unverified patient cannot do", () => {
  it("cannot add a file", async () => {
    const userId = await anUnverifiedPatient();
    await grantConsent(userId, { locale: "en" });
    await expect(
      addPatientFile(userId, { filename: "Blood report.pdf", data: PDF_BASE64 }),
    ).rejects.toMatchObject({ code: "verification_required" });
  });

  it("cannot book a doctor or start an intake", async () => {
    const patientId = await anUnverifiedPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    await expect(bookAppointment(patientId, { slotId: slot.id })).rejects.toMatchObject({
      code: "verification_required",
    });
    await expect(
      startIntake(patientId, { description: "A cough for two days.", locale: "en" }),
    ).rejects.toMatchObject({ code: "verification_required" });
  });

  it("can book once verified", async () => {
    const patientId = await anUnverifiedPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { code } = await issueVerification(patientId);
    await confirmVerification(patientId, code!);
    await expect(bookAppointment(patientId, { slotId: slot.id })).resolves.toHaveProperty(
      "id",
    );
  });
});

describe("with codes off", () => {
  beforeEach(() => {
    vi.stubEnv("VERIFICATION_DELIVERY", "");
  });

  it("lets a new patient book and describe the problem without a code", async () => {
    const patientId = await anUnverifiedPatient();
    const slot = await aSlot(await anApprovedDoctor());
    await expect(bookAppointment(patientId, { slotId: slot.id })).resolves.toHaveProperty(
      "id",
    );
    await grantConsent(patientId, { locale: "en" });
    await expect(
      startIntake(patientId, { description: "A cough for two days.", locale: "en" }),
    ).resolves.toHaveProperty("submissionId");
  });

  it("does not send the patient to the code page, until codes are turned on", async () => {
    await anUnverifiedPatient();
    const { token, user } = await login({
      identifier: "new@example.test",
      password: PASSWORD,
    });
    expect(user.verified).toBe(true);
    expect((await sessionUser(token))?.verified).toBe(true);
    vi.stubEnv("VERIFICATION_DELIVERY", "screen");
    expect((await sessionUser(token))?.verified).toBe(false);
  });

  it("issues no code", async () => {
    const patientId = await anUnverifiedPatient();
    await expect(issueVerification(patientId)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("refuses a value it does not know, so a typo cannot lock patients out", () => {
    for (const value of ["on", "true", "false", "sms"]) {
      expect(() => verificationOn({ VERIFICATION_DELIVERY: value })).toThrow(
        "VERIFICATION_DELIVERY",
      );
    }
  });
});

describe("changing the contact of a verified patient", () => {
  async function aVerifiedPatient() {
    const patientId = await anUnverifiedPatient();
    await issueVerification(patientId).then(({ code }) =>
      confirmVerification(patientId, code!),
    );
    expect(await verifiedAt(patientId)).not.toBeNull();
    return patientId;
  }
  const save = (patientId: string, contact: { email?: string; mobile?: string }) =>
    updatePatientProfile(patientId, { fullName: "New Patient", ...contact });

  it("keeps the account verified while the contact is the same", async () => {
    const patientId = await aVerifiedPatient();
    await save(patientId, { email: "New@example.test" });
    await save(patientId, {});
    expect(await verifiedAt(patientId)).not.toBeNull();
  });

  it("asks for a new code when the e-mail changes", async () => {
    const patientId = await aVerifiedPatient();
    await save(patientId, { email: "other@example.test" });
    expect(await verifiedAt(patientId)).toBeNull();
    await expect(
      bookAppointment(patientId, { slotId: (await aSlot(await anApprovedDoctor())).id }),
    ).rejects.toMatchObject({ code: "verification_required" });
  });

  it("asks for a new code when a mobile number is added or changed", async () => {
    const patientId = await aVerifiedPatient();
    await save(patientId, { mobile: "03001234567" });
    expect(await verifiedAt(patientId)).toBeNull();
    await issueVerification(patientId).then(({ code }) =>
      confirmVerification(patientId, code!),
    );
    await save(patientId, { mobile: "03007654321" });
    expect(await verifiedAt(patientId)).toBeNull();
  });

  it("leaves it alone when codes are off", async () => {
    const patientId = await aVerifiedPatient();
    vi.stubEnv("VERIFICATION_DELIVERY", "");
    await save(patientId, { email: "other@example.test" });
    expect(await verifiedAt(patientId)).not.toBeNull();
  });
});
