import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { getInterviewView, grantConsent, submitTurn } from "../interviews";
import { createAppointment, listAppointments } from "../reports";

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
      email: "list@clinic.test",
      passwordHash,
      displayName: "Dr L",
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

async function book(patientName: string, daysFromNow: number): Promise<string> {
  const created = await createAppointment(doctorA, {
    patientName,
    scheduledFor: new Date(Date.now() + daysFromNow * 86_400_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  return created.inviteUrl.split("/i/")[1];
}

/** Takes the interview to the end by skipping, which leaves a report waiting for the doctor. */
async function finish(token: string) {
  await grantConsent(token, "en", null, null);
  for (let guard = 0; guard < 30; guard += 1) {
    const view = await getInterviewView(token);
    if (!view.ok || view.completed || !view.question) return;
    await submitTurn(token, "", null, "skip");
  }
}

describe("listAppointments cap", () => {
  it("keeps the newest appointments when there are more than the cap, not the oldest", async () => {
    await book("Old", -30);
    await book("Mid", -2);
    await book("Soon", 1);
    await book("Later", 5);

    const rows = await listAppointments(doctorA, 3);

    expect(rows.map((row) => row.patientName).sort()).toEqual(["Later", "Mid", "Soon"]);
  });

  it("keeps a report still waiting for the doctor even when it is the oldest", async () => {
    const waiting = await book("Waiting", -60);
    await finish(waiting);
    await book("Mid", -2);
    await book("Soon", 1);
    await book("Later", 5);

    const rows = await listAppointments(doctorA, 2);

    const names = rows.map((row) => row.patientName);
    expect(names).toContain("Waiting");
    expect(names).toContain("Later");
  });

  it("prefers the appointment created last when several share the same slot", async () => {
    const slot = new Date(Date.now() + 86_400_000).toISOString();
    for (const patientName of ["First", "Second", "Third"]) {
      const created = await createAppointment(doctorA, {
        patientName,
        scheduledFor: slot,
        templateId: "general",
        locale: "en",
      });
      if (!created.ok) throw new Error(created.error);
    }

    const rows = await listAppointments(doctorA, 1);

    expect(rows.map((row) => row.patientName)).toEqual(["Third"]);
  });
});
