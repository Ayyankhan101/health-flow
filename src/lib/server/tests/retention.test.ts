import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  auditEvent,
  clinic,
  doctor,
  interviewSession,
  report,
  reportItem,
  retentionRun,
  utterance,
} from "@/db/schema";
import { GET as retentionCronRoute } from "@/app/api/cron/retention/route";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import type { CurrentDoctor } from "../auth";
import { grantConsent, submitTurn } from "../interviews";
import { correctReportItem, createAppointment } from "../reports";
import { runRetention } from "../retention";

let doctorA: CurrentDoctor;

beforeAll(async () => {
  await resetDatabase();
});

beforeEach(async () => {
  await resetDatabase();

  const [clinicRow] = await db.insert(clinic).values({ name: "Retention Clinic" }).returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [doctorRow] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: "retention@clinic.test",
      passwordHash,
      displayName: "Dr R",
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

/** Consent, trip a red flag (which writes a report), and hand back its keys. */
async function escalatedReport() {
  const created = await createAppointment(doctorA, {
    patientName: "Retention Test",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  const token = created.inviteUrl.split("/i/")[1];

  await grantConsent(token, "en", null, null);
  const turn = await submitTurn(token, "I have chest pain and cannot breathe", null);
  if (!turn.ok) throw new Error(turn.reason);

  const [createdReport] = await db.select().from(report).limit(1);
  const [item] = await db
    .select()
    .from(reportItem)
    .where(eq(reportItem.slotKey, "chief_complaint"));
  const [spoken] = await db.select().from(utterance).limit(1);

  expect(item.verified).toBe(true);
  expect(item.sourceUtteranceId).toBe(spoken.id);

  return { reportId: createdReport.id, itemId: item.id, utteranceId: spoken.id };
}

async function ageTranscript(utteranceId: string) {
  await db
    .update(utterance)
    .set({ createdAt: new Date(Date.now() - 31 * 86_400_000) })
    .where(eq(utterance.id, utteranceId));
}

describe("report items after transcript retention", () => {
  it("degrades a provided item to unverified instead of leaving a source-less fact", async () => {
    const { reportId, itemId, utteranceId } = await escalatedReport();
    const [before] = await db.select().from(report).where(eq(report.id, reportId));

    await ageTranscript(utteranceId);
    const result = await runRetention();
    expect(result.transcriptsDeleted).toBe(1);
    expect(result.itemsDegraded).toBe(1);

    // The transcript is gone, but the item itself must survive…
    expect(await db.select().from(utterance).where(eq(utterance.id, utteranceId))).toHaveLength(
      0,
    );
    const [item] = await db.select().from(reportItem).where(eq(reportItem.id, itemId));
    expect(item).toBeTruthy();

    // …and it must no longer be presented as verified history (CONTEXT.md:
    // an item without a supporting utterance is unverified).
    expect(item.sourceUtteranceId).toBeNull();
    expect(item.verified).toBe(false);

    // The stored quality snapshot must reflect the degradation too.
    const [after] = await db.select().from(report).where(eq(report.id, reportId));
    expect(after.quality.verified).toBe(before.quality.verified - 1);
    expect(after.quality.unverified).toBe(before.quality.unverified + 1);
  });

  it("keeps a doctor-corrected item verified: its authority is the revision, not the quote", async () => {
    const { reportId, itemId, utteranceId } = await escalatedReport();

    const correction = await correctReportItem(
      doctorA,
      itemId,
      "Chest pain since Tuesday, patient phoned to confirm",
      "Patient called the clinic to clarify the timeline",
    );
    expect(correction.ok).toBe(true);

    const [before] = await db.select().from(report).where(eq(report.id, reportId));

    await ageTranscript(utteranceId);
    const result = await runRetention();
    expect(result.transcriptsDeleted).toBe(1);
    expect(result.itemsDegraded).toBe(0);

    const [item] = await db.select().from(reportItem).where(eq(reportItem.id, itemId));
    expect(item.sourceUtteranceId).toBeNull();
    expect(item.verified).toBe(true);
    expect(item.value).toBe("Chest pain since Tuesday, patient phoned to confirm");

    const [after] = await db.select().from(report).where(eq(report.id, reportId));
    expect(after.quality).toEqual(before.quality);
  });
});

describe("retention cron route", () => {
  const originalSecret = process.env.CRON_SECRET;
  const url = "http://127.0.0.1:3055/api/cron/retention";

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it("fails closed: 503 without CRON_SECRET, 401 on a wrong or missing bearer", async () => {
    delete process.env.CRON_SECRET;
    expect((await retentionCronRoute(new Request(url))).status).toBe(503);

    process.env.CRON_SECRET = "the-real-secret";
    expect((await retentionCronRoute(new Request(url))).status).toBe(401);
    const wrong = await retentionCronRoute(
      new Request(url, { headers: { authorization: "Bearer not-the-secret" } }),
    );
    expect(wrong.status).toBe(401);

    // No retention work may happen on the refusal paths.
    expect(await db.select().from(retentionRun)).toHaveLength(0);
  });

  it("runs retention end to end with the correct bearer token", async () => {
    process.env.CRON_SECRET = "the-real-secret";
    const response = await retentionCronRoute(
      new Request(url, { headers: { authorization: "Bearer the-real-secret" } }),
    );
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      ok?: boolean;
      transcriptsDeleted?: number;
      itemsDegraded?: number;
      rateLimitWindowsDeleted?: number;
    };
    expect(body.ok).toBe(true);
    expect(typeof body.transcriptsDeleted).toBe("number");
    expect(typeof body.itemsDegraded).toBe("number");
    expect(typeof body.rateLimitWindowsDeleted).toBe("number");

    const runs = await db.select().from(retentionRun);
    expect(runs).toHaveLength(1);

    const audits = await db.select().from(auditEvent);
    expect(audits.some((event) => event.action === "retention.run")).toBe(true);
  });
});
