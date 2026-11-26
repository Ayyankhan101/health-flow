import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson } from "@/lib/server/http";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { getInterviewView } from "@/lib/server/interviews";
import { createTimer } from "@/lib/server/timing";
import { hashToken } from "@/packages/tenancy";
import { STT_LANGUAGE_CODE, createSpeechProvider } from "@/packages/speech";

export const dynamic = "force-dynamic";

interface Body {
  audio?: string;
  contentType?: string;
}

const ALLOWED_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
]);
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

/**
 * Clip transcription for the interview's voice answers (multilingual voice
 * plan): the sidecar detects the spoken language and returns text; the
 * transcript lands in the answer box for the patient to review before they
 * submit — nothing is recorded until the normal turn path records it.
 * Errors are stable codes; the client maps them to localized copy.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "cross_origin" }, 403);
  }

  const { token } = await context.params;
  const limit = await consumeRateLimit(`transcribe:${hashToken(token)}`, 20, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const timer = createTimer("transcribe");
  const view = await timer.span("view", () => getInterviewView(token));
  if (!view.ok) {
    return json({ error: "interview_not_found" }, 404);
  }
  if (view.needsConsent || view.completed || !view.question) {
    return json({ error: "no_question" }, 409);
  }
  if (!view.voiceEnabled) {
    return json({ error: "voice_unavailable" }, 409);
  }

  const body = await readJson<Body>(request);
  const audio = body?.audio ?? "";
  const contentType = (body?.contentType ?? "").split(";")[0].trim().toLowerCase();
  const bytes = Buffer.from(audio, "base64");

  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > MAX_AUDIO_BYTES ||
    !ALLOWED_TYPES.has(contentType)
  ) {
    return json({ error: "invalid_audio" }, 400);
  }

  try {
    const result = await timer.span("stt", () =>
      createSpeechProvider().transcribe({
        audio: new Uint8Array(bytes),
        contentType,
        // The patient already chose their language on the consent screen; passing
        // it lets the sidecar skip its language-detection model.
        language: STT_LANGUAGE_CODE[view.locale],
      }),
    );
    return json({ languageCode: result.languageCode, text: result.text });
  } catch {
    return json({ error: "transcribe_failed" }, 502);
  } finally {
    timer.flush({ audioBytes: bytes.byteLength });
  }
}
