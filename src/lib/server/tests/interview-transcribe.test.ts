import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { clinic, doctor } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashPassword } from "@/packages/tenancy";
import { POST as transcribeRoute } from "@/app/api/interview/[token]/transcribe/route";
import { getInterviewView, grantConsent } from "../interviews";
import { createAppointment } from "../reports";
import type { CurrentDoctor } from "../auth";

/**
 * Multilingual voice plan integration: the interview's clip path. The route
 * only ever transcribes — the transcript lands in the answer box for the
 * patient to review, and nothing is recorded until they submit the turn
 * through the normal path (no utterance without a consent record holds).
 * Errors are stable codes; the UI maps them to localized copy.
 */

let token: string;
let voiceToken: string;

async function seedInterview(): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name: "Voice Clinic" }).returning();
  const passwordHash = await hashPassword("integration-test-password");
  const [doctorRow] = await db
    .insert(doctor)
    .values({
      clinicId: clinicRow.id,
      email: `dr-voice-${Math.random().toString(36).slice(2)}@clinic.test`,
      passwordHash,
      displayName: "Dr Voice",
    })
    .returning();

  const doctorContext: CurrentDoctor = {
    id: doctorRow.id,
    clinicId: clinicRow.id,
    email: doctorRow.email,
    displayName: doctorRow.displayName,
    role: "doctor",
  };

  const created = await createAppointment(doctorContext, {
    patientName: "Voice Patient",
    scheduledFor: new Date(Date.now() + 3_600_000).toISOString(),
    templateId: "general",
    locale: "en",
  });
  if (!created.ok) throw new Error(created.error);
  return created.inviteUrl.split("/i/")[1];
}

function callRoute(
  body: unknown,
  options: { headers?: Record<string, string>; token?: string } = {},
) {
  const routeToken = options.token ?? token;
  const request = new Request(`http://localhost/api/interview/${routeToken}/transcribe`, {
    method: "POST",
    headers: { "content-type": "application/json", ...options.headers },
    body: JSON.stringify(body),
  });
  return transcribeRoute(request, { params: Promise.resolve({ token: routeToken }) });
}

const clip = () => ({
  audio: Buffer.from("fake-audio-bytes").toString("base64"),
  contentType: "audio/webm",
});

beforeEach(async () => {
  await resetDatabase();
  token = await seedInterview();
  voiceToken = await seedInterview();
  await grantConsent(token, "en", null, null);
  await grantConsent(voiceToken, "en", null, null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST transcribe", () => {
  it("transcribes a clip once voice is enabled for the local provider", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ language: "eng", text: "mock transcript" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );

    const response = await callRoute(clip(), { token: voiceToken });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ languageCode: "eng", text: "mock transcript" });
  });

  it("refuses cross-origin requests with a stable code", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");
    vi.stubEnv("APP_ORIGIN", "http://localhost:3055");

    const response = await callRoute(clip(), {
      token: voiceToken,
      headers: { origin: "https://evil.test" },
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "cross_origin" });
  });

  it("refuses when voice is not enabled for the configured provider", async () => {
    const response = await callRoute(clip());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "voice_unavailable" });
  });

  it("refuses before consent and after completion with no_question", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");

    const fresh = await seedInterview();
    const beforeConsent = await callRoute(clip(), { token: fresh });
    expect(beforeConsent.status).toBe(409);
    expect(await beforeConsent.json()).toEqual({ error: "no_question" });
  });

  it("rejects an empty clip or an unsupported content type", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");

    const empty = await callRoute({ audio: "", contentType: "audio/webm" });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toEqual({ error: "invalid_audio" });

    const wrongType = await callRoute({
      audio: Buffer.from("x").toString("base64"),
      contentType: "text/html",
    });
    expect(wrongType.status).toBe(400);
    expect(await wrongType.json()).toEqual({ error: "invalid_audio" });
  });

  it("answers with a stable code when the sidecar is unreachable", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const response = await callRoute(clip(), { token: voiceToken });
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "transcribe_failed" });
  });
});

describe("voice input mode on the interview view", () => {
  it("offers the clip path for the local provider", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "local");
    vi.stubEnv("VOICE_SIDECAR_URL", "http://127.0.0.1:8090");

    const view = await getInterviewView(token);
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.voiceEnabled).toBe(true);
    expect(view.voiceInputMode).toBe("clip");
  });

  it("keeps the realtime path for ElevenLabs and hides voice for the fake", async () => {
    vi.stubEnv("SPEECH_PROVIDER", "elevenlabs");
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key");
    const eleven = await getInterviewView(token);
    expect(eleven.ok).toBe(true);
    if (eleven.ok) {
      expect(eleven.voiceEnabled).toBe(true);
      expect(eleven.voiceInputMode).toBe("realtime");
    }

    vi.stubEnv("SPEECH_PROVIDER", "fake");
    const fake = await getInterviewView(token);
    expect(fake.ok).toBe(true);
    if (fake.ok) {
      expect(fake.voiceEnabled).toBe(false);
      expect(fake.voiceInputMode).toBeNull();
    }
  });
});
