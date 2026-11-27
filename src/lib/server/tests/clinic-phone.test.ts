import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { getInterviewView } from "../interviews";
import { createAppointment } from "../reports";

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();
});

async function doctorAt(clinicValues: {
  name: string;
  phone?: string;
}): Promise<CurrentDoctor> {
  const [clinicRow] = await db.insert(clinic).values(clinicValues).returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: "phone@clinic.test",
      passwordHash,
      displayName: "Dr P",
      role: "admin",
    })
    .returning();
  return {
    id: row.id,
    clinicId: clinicRow.id,
    email: row.email,
    displayName: row.displayName,
    role: "admin",
  };
}

async function tokenFor(doctorContext: CurrentDoctor): Promise<string> {
  const created = await createAppointment(doctorContext, {
    patientName: "Bashir",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  return created.inviteUrl.split("/i/")[1];
}

describe("clinic phone on the interview view", () => {
  it("gives the patient the clinic's number so they can call for help", async () => {
    const token = await tokenFor(
      await doctorAt({ name: "Shifa", phone: "021 111 222 333" }),
    );
    const view = await getInterviewView(token);
    if (!view.ok) throw new Error(view.reason);
    expect(view.clinicPhone).toBe("021 111 222 333");
  });

  it("is null when the clinic has not set one", async () => {
    const token = await tokenFor(await doctorAt({ name: "Shifa" }));
    const view = await getInterviewView(token);
    if (!view.ok) throw new Error(view.reason);
    expect(view.clinicPhone).toBeNull();
  });
});
