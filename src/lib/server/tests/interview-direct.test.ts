import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor, slotValue } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";

const extract = vi.fn();

vi.mock("@/packages/llm", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/packages/llm")>();
  return { ...original, createLlmProvider: () => ({ extract }) };
});

const { getInterviewView, grantConsent, submitTurn } = await import("../interviews");
const { createAppointment } = await import("../reports");

let doctorA: CurrentDoctor;

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  extract.mockReset();
  extract.mockRejectedValue(new Error("the model must not be called for a tap"));
  await resetDatabase();

  const [clinicRow] = await db.insert(clinic).values({ name: "Shifa Clinic" }).returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [doctorRow] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: "direct@clinic.test",
      passwordHash,
      displayName: "Dr D",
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

/** Starts an interview and skips ahead until `questionId` is the one on screen. */
async function interviewAt(questionId: string) {
  const created = await createAppointment(doctorA, {
    patientName: "Bashir",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  const token = created.inviteUrl.split("/i/")[1];
  await grantConsent(token, "en", null, null);

  for (let guard = 0; guard < 20; guard += 1) {
    const view = await getInterviewView(token);
    if (!view.ok || !view.question) throw new Error("question not reached");
    if (view.question.id === questionId) return token;
    const skipped = await submitTurn(token, "", null, "skip");
    if (!skipped.ok) throw new Error(skipped.reason);
  }
  throw new Error("question not reached");
}

describe("answers given by tapping a button", () => {
  it("are recorded without calling the model", async () => {
    const token = await interviewAt("general.has_pain");

    const result = await submitTurn(token, "Yes", null);
    if (!result.ok) throw new Error(result.reason);

    expect(extract).not.toHaveBeenCalled();
    const stored = (await db.select().from(slotValue)).find((row) => row.slotKey === "has_pain");
    expect(stored?.value).toBe("yes");
    expect(stored?.status).toBe("provided");
    // The conditional follow-up opens, as it does after a typed yes.
    expect(result.view.question?.id).toBe("general.pain_location");
  });

  it("record a scale number without calling the model", async () => {
    const token = await interviewAt("general.severity");

    const result = await submitTurn(token, "7", null);
    if (!result.ok) throw new Error(result.reason);

    expect(extract).not.toHaveBeenCalled();
    const stored = (await db.select().from(slotValue)).find((row) => row.slotKey === "severity");
    expect(stored?.value).toBe(7);
  });

  it("still send a typed sentence to the model", async () => {
    const token = await interviewAt("general.has_pain");
    extract.mockResolvedValue({
      intent: "answer",
      updates: [{ slot: "has_pain", value: "yes", quote: "yes" }],
    });

    await submitTurn(token, "yes in my knee", null);

    expect(extract).toHaveBeenCalledTimes(1);
  });
});
