import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { listDirectory } from "../directory";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

async function seedDoctor(values: {
  clinicId: string;
  email: string;
  displayName: string;
  speciality?: string | null;
  active?: boolean;
}): Promise<void> {
  const passwordHash = await hashPassword("integration-test-password");
  await db.insert(doctor).values({
    clinicId: values.clinicId,
    email: values.email,
    passwordHash,
    displayName: values.displayName,
    speciality: values.speciality ?? null,
    active: values.active ?? true,
  });
}

/**
 * Phase 2: the patient sees a read-only directory — name and speciality —
 * before booking. A patient account is not clinic-scoped (ADR-0008), so the
 * list spans clinics and booking derives the clinic from the chosen doctor.
 */
describe("listDirectory", () => {
  it("returns every active doctor with name and speciality, ordered by name", async () => {
    const clinicId = await seedClinic("Directory Clinic");
    await seedDoctor({
      clinicId,
      email: "amir@clinic.test",
      displayName: "Dr. Aamir",
      speciality: "Cardiology",
    });
    await seedDoctor({
      clinicId,
      email: "biba@clinic.test",
      displayName: "Dr. Biba",
      speciality: "Dermatology",
    });

    expect(await listDirectory()).toEqual([
      { id: expect.any(String), displayName: "Dr. Aamir", speciality: "Cardiology" },
      { id: expect.any(String), displayName: "Dr. Biba", speciality: "Dermatology" },
    ]);
  });

  it("keeps inactive doctors out of the directory", async () => {
    const clinicId = await seedClinic("Directory Clinic");
    await seedDoctor({
      clinicId,
      email: "closed@clinic.test",
      displayName: "Dr. Closed",
      speciality: "General practice",
      active: false,
    });

    expect(await listDirectory()).toEqual([]);
  });

  it("lists a doctor who has no speciality yet, as null", async () => {
    const clinicId = await seedClinic("Directory Clinic");
    await seedDoctor({
      clinicId,
      email: "noor@clinic.test",
      displayName: "Dr. Noor",
      speciality: null,
    });

    expect(await listDirectory()).toEqual([
      { id: expect.any(String), displayName: "Dr. Noor", speciality: null },
    ]);
  });

  it("spans clinics: a patient account is tied to none until booking", async () => {
    const first = await seedClinic("First Clinic");
    const second = await seedClinic("Second Clinic");
    await seedDoctor({
      clinicId: first,
      email: "one@clinic.test",
      displayName: "Dr. One",
      speciality: "General practice",
    });
    await seedDoctor({
      clinicId: second,
      email: "two@clinic.test",
      displayName: "Dr. Two",
      speciality: "Paediatrics",
    });

    const rows = await listDirectory();
    expect(rows.map((row) => row.displayName)).toEqual(["Dr. One", "Dr. Two"]);
  });

  it("returns an empty directory when the database has no doctors", async () => {
    expect(await listDirectory()).toEqual([]);
  });
});
