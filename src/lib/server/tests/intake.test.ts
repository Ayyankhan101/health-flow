import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { rateLimit, reportVersion, utterance } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import type { LlmProvider } from "@/packages/llm";
import { grantConsent, withdrawConsent } from "../consent";
import { answerFollowUp, currentDraft, startIntake, transcribeClip } from "../intake";
import { patientReport, saveReport } from "../reports";
import { aPatient, stopTheClock } from "./fixtures";

const DESCRIPTION = "I have a headache for 3 days. I am taking Panadol.";

const broken: LlmProvider = {
  id: "broken",
  extract: async () => {
    throw new Error("vendor down");
  },
};

async function aConsentingPatient() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

beforeEach(async () => {
  await resetDatabase();
});

describe("consent", () => {
  it("stores nothing before consent", async () => {
    const patientId = await aPatient();
    await expect(
      startIntake(patientId, { description: DESCRIPTION, locale: "en" }),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect(await db.select().from(utterance)).toEqual([]);
  });

  it("stops AI processing once withdrawn", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
    });
    await withdrawConsent(patientId);
    await expect(
      answerFollowUp(patientId, draft.submissionId, { text: "6" }),
    ).rejects.toMatchObject({ code: "consent_required" });
    await expect(
      transcribeClip(patientId, {
        audio: "AAAA",
        contentType: "audio/webm",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "consent_required" });
  });
});

describe("voice", () => {
  const clip = { audio: "AAAA", contentType: "audio/webm;codecs=opus", locale: "ps" };
  const hears = (text: string) => ({
    id: "stub",
    transcribe: vi.fn(async (_args: { contentType: string; language?: string }) => ({
      languageCode: "pus",
      text,
    })),
  });

  it.each([
    ["en", "eng"],
    ["ur", "urd"],
    ["roman_ur", "urd"],
    ["ps", "pus"],
  ])("listens for the language of a patient using %s", async (locale, language) => {
    const patientId = await aConsentingPatient();
    const speech = hears("سر درد");
    expect(await transcribeClip(patientId, { ...clip, locale }, speech)).toEqual({
      text: "سر درد",
    });
    expect(speech.transcribe.mock.calls[0]![0]).toMatchObject({
      contentType: "audio/webm",
      language,
    });
  });

  it("logs which setting is wrong, and tells the patient to type", async () => {
    const patientId = await aConsentingPatient();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("SPEECH_PROVIDER", "azzure");
    try {
      await expect(transcribeClip(patientId, clip)).rejects.toMatchObject({
        code: "transcribe_failed",
      });
      expect(log.mock.calls.flat().join(" ")).toContain(
        "Unknown SPEECH_PROVIDER: azzure",
      );
    } finally {
      vi.unstubAllEnvs();
      log.mockRestore();
    }
  });

  it("takes sixty recordings a day from one patient, then asks them to type", async () => {
    stopTheClock();
    const patientId = await aConsentingPatient();
    const speech = hears("headache");
    const midday = new Date("2027-01-05T12:00:00+05:00").getTime();
    for (let made = 0; made < 60; made += 1) {
      // Twenty a minute is a limit of its own.
      vi.setSystemTime(midday + Math.floor(made / 20) * 60_000);
      await transcribeClip(patientId, clip, speech);
    }
    vi.setSystemTime(midday + 10 * 60_000);
    await expect(transcribeClip(patientId, clip, speech)).rejects.toMatchObject({
      code: "voice_limit",
      status: 429,
    });
    expect(speech.transcribe).toHaveBeenCalledTimes(60);
    expect(await transcribeClip(await aConsentingPatient(), clip, speech)).toEqual({
      text: "headache",
    });

    vi.setSystemTime(midday + 24 * 60 * 60_000);
    expect(await transcribeClip(patientId, clip, speech)).toEqual({ text: "headache" });
  });

  it("does not count a recording that the company could not read", async () => {
    stopTheClock();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const patientId = await aConsentingPatient();
    const down = {
      id: "down",
      transcribe: async () => {
        throw new Error("vendor down");
      },
    };
    const midday = new Date("2027-01-05T12:00:00+05:00").getTime();
    try {
      for (let made = 0; made < 60; made += 1) {
        vi.setSystemTime(midday + Math.floor(made / 20) * 60_000);
        await expect(transcribeClip(patientId, clip, down)).rejects.toMatchObject({
          code: "transcribe_failed",
          status: 502,
        });
      }
    } finally {
      log.mockRestore();
    }
    vi.setSystemTime(midday + 10 * 60_000);
    expect(await transcribeClip(patientId, clip, hears("headache"))).toEqual({
      text: "headache",
    });
  });

  it("says so when nothing was heard", async () => {
    const patientId = await aConsentingPatient();
    await expect(transcribeClip(patientId, clip, hears(" "))).rejects.toMatchObject({
      code: "transcribe_failed",
      status: 422,
    });
  });
});

describe("intake", () => {
  it("rejects an empty description", async () => {
    const patientId = await aConsentingPatient();
    await expect(
      startIntake(patientId, { description: "  ", locale: "en" }),
    ).rejects.toMatchObject({ code: "empty_description" });
  });

  it("tells a resumed draft when it was started", async () => {
    const patientId = await aConsentingPatient();
    const before = Date.now();
    await startIntake(patientId, { description: DESCRIPTION, locale: "en" });
    const draft = await currentDraft(patientId);
    expect(Date.parse(draft!.startedAt)).toBeGreaterThanOrEqual(before - 2000);
    expect(Date.parse(draft!.startedAt)).toBeLessThanOrEqual(Date.now() + 2000);
  });

  it("asks only for what is missing, lets the patient skip, then drafts the report", async () => {
    const patientId = await aConsentingPatient();
    let draft = await startIntake(patientId, { description: DESCRIPTION, locale: "en" });
    expect(draft.question?.slot).toBe("severity");

    draft = await answerFollowUp(patientId, draft.submissionId, { text: "6" });
    expect(draft.question?.slot).toBe("allergies");

    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    expect(draft.question?.slot).toBe("prior_consultation");

    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    expect(draft.question).toBeNull();
    expect(draft.status).toBe("ready");

    const report = await patientReport(patientId, draft.submissionId);
    const item = (slot: string) =>
      report.content.items.find((entry) => entry.slot === slot)!;
    expect(item("severity").value).toBe("6 / 10");
    expect(item("duration")).toMatchObject({
      status: "provided",
      quote: "for 3 days",
      by: "ai",
    });
    expect(item("allergies")).toMatchObject({ status: "not_provided", value: null });
    expect(report.content.originalWords).toEqual([DESCRIPTION, "6"]);
    expect(report.version).toBe(1);
  });

  it("keeps the patient's wording when a number was expected and not given", async () => {
    const patientId = await aConsentingPatient();
    let draft = await startIntake(patientId, { description: DESCRIPTION, locale: "en" });
    draft = await answerFollowUp(patientId, draft.submissionId, {
      text: "very bad at night",
    });
    expect(draft.question?.slot).toBe("allergies");
    draft = await answerFollowUp(patientId, draft.submissionId, {
      text: "none that I know",
    });
    draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    const report = await patientReport(patientId, draft.submissionId);
    expect(report.content.items.find((i) => i.slot === "severity")!.value).toBe(
      "very bad at night",
    );
  });

  it("still records the patient's words when the model is down", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(
      patientId,
      { description: "My stomach hurts.", locale: "en" },
      broken,
    );
    expect(draft.question?.slot).toBe("duration");
    const after = await answerFollowUp(
      patientId,
      draft.submissionId,
      { text: "a week" },
      broken,
    );
    expect(after.question?.slot).toBe("severity");
  });

  it("keeps one draft per patient", async () => {
    const patientId = await aConsentingPatient();
    const first = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
    });
    const second = await startIntake(patientId, {
      description: "My back hurts.",
      locale: "en",
    });
    expect(second.submissionId).not.toBe(first.submissionId);
    expect((await currentDraft(patientId))?.submissionId).toBe(second.submissionId);
  });

  it("never lets one patient touch another's submission", async () => {
    const owner = await aConsentingPatient();
    const stranger = await aConsentingPatient();
    const draft = await startIntake(owner, { description: DESCRIPTION, locale: "en" });
    await expect(patientReport(stranger, draft.submissionId)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(
      answerFollowUp(stranger, draft.submissionId, { text: "6" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("red flags", () => {
  it("stops the follow-up questions on an emergency", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: "I have severe chest pain and I cannot breathe.",
      locale: "en",
    });
    expect(draft.redFlag?.severity).toBe("emergency");
    expect(draft.question).toBeNull();
    expect(draft.status).toBe("ready");
  });

  it("does not fire on a symptom the patient denies", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: "I have a cough but no chest pain.",
      locale: "en",
    });
    expect(draft.redFlag).toBeNull();
  });

  it("fires on Urdu typed while the screen is in English", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: "مجھے سانس نہیں آ رہی",
      locale: "en",
    });
    expect(draft.redFlag).not.toBeNull();
  });
});

describe("the report", () => {
  async function aReadyReport() {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: `${DESCRIPTION} It is 5/10. No known allergies. I have not seen a doctor.`,
      locale: "en",
    });
    expect(draft.status).toBe("ready");
    return { patientId, submissionId: draft.submissionId };
  }

  it("keeps the AI draft and saves the patient's correction as a new version", async () => {
    const { patientId, submissionId } = await aReadyReport();
    await saveReport(patientId, submissionId, {
      duration: "for 3 days",
      current_medicines: "I stopped Panadol yesterday",
    });
    const report = await patientReport(patientId, submissionId);
    const item = (slot: string) =>
      report.content.items.find((entry) => entry.slot === slot)!;
    expect(report.status).toBe("submitted");
    expect(report.version).toBe(2);
    expect(item("duration").by).toBe("ai");
    expect(item("current_medicines")).toMatchObject({
      by: "patient",
      value: "I stopped Panadol yesterday",
    });
    expect(await db.select().from(reportVersion)).toHaveLength(2);
  });

  it("is encrypted at rest", async () => {
    const { patientId, submissionId } = await aReadyReport();
    await saveReport(patientId, submissionId, {});
    const stored = [
      ...(await db.select().from(reportVersion)).map((row) => row.contentCipher),
      ...(await db.select().from(utterance)).map((row) => row.textCipher),
    ].join(" ");
    expect(stored).not.toContain("Panadol");
  });
});

describe("the limit on how often the AI is asked", () => {
  it("tells the patient to try again in a few minutes, not in a minute", async () => {
    stopTheClock();
    const patientId = await aConsentingPatient();
    // The window is ten minutes long, and this patient has used all of it.
    const windowStart = new Date(Math.floor(Date.now() / 600_000) * 600_000);
    await db
      .insert(rateLimit)
      .values({ key: `intake:${patientId}`, windowStart, count: 40 });
    await expect(
      startIntake(patientId, { description: DESCRIPTION, locale: "en" }),
    ).rejects.toMatchObject({ code: "rate_limited_later", status: 429 });
    expect(await db.select().from(utterance)).toEqual([]);
  });
});
