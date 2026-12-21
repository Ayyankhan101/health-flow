import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { registerPatient } from "../accounts";
import { bookAppointment } from "../appointments";
import { startIntake } from "../intake";
import { confirmVerification, issueVerification } from "../verification";
import { aSlot, anApprovedDoctor, PASSWORD } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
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
    const patientId = await anUnverifiedPatient();
    for (let i = 0; i < 5; i += 1) await issueVerification(patientId);
    await expect(issueVerification(patientId)).rejects.toMatchObject({
      code: "rate_limited",
    });
  });
});

describe("what an unverified patient cannot do", () => {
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
