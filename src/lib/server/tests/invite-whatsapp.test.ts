import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { createAppointment, reissueInvitation } from "../reports";

let doctorA: CurrentDoctor;

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();

  const [clinicRow] = await db
    .insert(clinic)
    .values({ name: "Shifa Clinic" })
    .returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [doctorRow] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: "wa@clinic.test",
      passwordHash,
      displayName: "Dr W",
      role: "admin",
    })
    .returning();

  doctorA = {
    id: doctorRow.id,
    clinicId: clinicRow.id,
    email: doctorRow.email,
    displayName: doctorRow.displayName,
    role: "admin",
  };
});

const base = {
  patientName: "Bashir",
  scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
  templateId: "general",
};

describe("WhatsApp invitation link", () => {
  it("is prepared for the patient's own number, with the link in their language", async () => {
    const created = await createAppointment(doctorA, {
      ...base,
      phone: "0300 1234567",
      locale: "ur",
    });
    if (!created.ok) throw new Error(created.error);

    expect(created.whatsappUrl).toMatch(/^https:\/\/wa\.me\/923001234567\?text=/);
    const text = decodeURIComponent(created.whatsappUrl!.split("?text=")[1]);
    expect(text).toContain(created.inviteUrl);
    expect(text).toContain("Shifa Clinic");
    // Urdu message, not the English one.
    expect(text).toMatch(/[؀-ۿ]/);
  });

  it("is null when the clinic did not record a phone number", async () => {
    const created = await createAppointment(doctorA, { ...base, locale: "en" });
    if (!created.ok) throw new Error(created.error);
    expect(created.whatsappUrl).toBeNull();
  });

  it("is prepared again for a re-issued link, pointing at the new token", async () => {
    const created = await createAppointment(doctorA, {
      ...base,
      phone: "03001234567",
      locale: "en",
    });
    if (!created.ok) throw new Error(created.error);

    const again = await reissueInvitation(doctorA, created.appointmentId);
    if (!again.ok) throw new Error(again.error);

    expect(again.inviteUrl).not.toBe(created.inviteUrl);
    const text = decodeURIComponent(again.whatsappUrl!.split("?text=")[1]);
    expect(text).toContain(again.inviteUrl);
    expect(text).not.toContain(created.inviteUrl);
  });
});
