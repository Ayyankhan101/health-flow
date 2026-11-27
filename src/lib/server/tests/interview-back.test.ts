import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { auditEvent, clinic, doctor, slotValue, utterance } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { getInterviewView, goBack, grantConsent, submitTurn } from "../interviews";
import { createAppointment } from "../reports";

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
      email: "back@clinic.test",
      passwordHash,
      displayName: "Dr B",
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

async function startedInterview() {
  const created = await createAppointment(doctorA, {
    patientName: "Bashir",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  const token = created.inviteUrl.split("/i/")[1];
  await grantConsent(token, "en", null, null);
  return token;
}

async function answer(token: string, text: string) {
  const result = await submitTurn(token, text, null);
  if (!result.ok) throw new Error(result.reason);
  return result.view;
}

describe("going back", () => {
  it("has nothing to go back to at the first question", async () => {
    const token = await startedInterview();
    const view = await getInterviewView(token);
    if (!view.ok) throw new Error(view.reason);
    expect(view.canGoBack).toBe(false);

    const result = await goBack(token, view.question!.id);
    if (!result.ok) throw new Error(result.reason);
    expect(result.view.question?.id).toBe(view.question!.id);
  });

  it("re-opens the previous question and forgets its answer, keeping the transcript", async () => {
    const token = await startedInterview();
    const second = await answer(token, "a bad headache");
    expect(second.canGoBack).toBe(true);
    const first = "general.chief_complaint";

    const result = await goBack(token, second.question!.id);
    if (!result.ok) throw new Error(result.reason);

    expect(result.view.question?.id).toBe(first);
    expect(result.view.progress.answered).toBe(0);
    expect(result.view.canGoBack).toBe(false);

    const slots = await db.select().from(slotValue);
    expect(slots.find((row) => row.slotKey === "chief_complaint")).toBeUndefined();
    // The words the patient said stay on record: consent and audit rules.
    expect(await db.select().from(utterance)).toHaveLength(1);
    const events = await db.select().from(auditEvent);
    expect(events.some((event) => event.action === "interview.back")).toBe(true);
  });

  it("lets the patient answer again and carry on", async () => {
    const token = await startedInterview();
    const second = await answer(token, "a bad headache");
    await goBack(token, second.question!.id);

    const view = await answer(token, "actually a stomach ache");
    expect(view.question?.id).toBe(second.question!.id);
    expect(view.canGoBack).toBe(true);
  });

  it("ignores a repeated tap on the same screen instead of going back twice", async () => {
    const token = await startedInterview();
    await answer(token, "a bad headache");
    const third = await answer(token, "two days ago");
    const shown = third.question!.id;

    const once = await goBack(token, shown);
    const twice = await goBack(token, shown);
    if (!once.ok || !twice.ok) throw new Error("goBack failed");

    expect(once.view.question?.id).toBe("general.onset");
    expect(twice.view.question?.id).toBe("general.onset");
    expect(twice.view.progress.answered).toBe(1);
  });

  it("refuses before consent", async () => {
    const created = await createAppointment(doctorA, {
      patientName: "Bashir",
      scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
      templateId: "general",
      locale: "en",
    });
    if (!created.ok) throw new Error(created.error);
    const token = created.inviteUrl.split("/i/")[1];

    const result = await goBack(token, "general.chief_complaint");
    expect(result).toEqual({ ok: false, reason: "consent_required" });
  });

  it("refuses once the interview is stopped", async () => {
    const token = await startedInterview();
    const view = await getInterviewView(token);
    if (!view.ok) throw new Error(view.reason);
    await submitTurn(token, "", null, "stop");

    const result = await goBack(token, view.question!.id);
    expect(result).toEqual({ ok: false, reason: "completed" });
  });
});
