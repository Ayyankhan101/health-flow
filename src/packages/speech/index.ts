import { ElevenLabsSpeechProvider } from "./lib/elevenlabs";
import { FakeSpeechProvider, silentWav } from "./lib/fake";
import { LocalMmsSpeechProvider } from "./lib/local";
import type { SpeechProvider } from "./lib/types";

export type {
  ElevenLabsConfig,
  RealtimeSession,
  SpeakResult,
  SpeechProvider,
  TranscribeResult,
} from "./lib/types";
export type { LocalVoiceConfig } from "./lib/local";
export {
  PASHTTO_VOICE_FLAG_NOTE,
  STT_LANGUAGE_CODE,
  TTS_LANGUAGE_CODE,
} from "./lib/languages";
export { createSynthesisCache, synthesizeCached } from "./lib/cache";
export { FakeSpeechProvider, silentWav } from "./lib/fake";
export { ElevenLabsSpeechProvider } from "./lib/elevenlabs";
export { LocalMmsSpeechProvider } from "./lib/local";

export function createSpeechProvider(
  env: Record<string, string | undefined> = process.env,
): SpeechProvider {
  const requested = (env.SPEECH_PROVIDER ?? "fake").toLowerCase();

  if (requested === "elevenlabs") {
    if (!env.ELEVENLABS_API_KEY) {
      throw new Error("SPEECH_PROVIDER=elevenlabs requires ELEVENLABS_API_KEY");
    }
    return new ElevenLabsSpeechProvider({
      apiKey: env.ELEVENLABS_API_KEY,
      voiceId: env.ELEVENLABS_TTS_VOICE_ID ?? "",
      modelId: env.ELEVENLABS_TTS_MODEL ?? "eleven_v3",
    });
  }

  if (requested === "local") {
    if (!env.VOICE_SIDECAR_URL) {
      throw new Error("SPEECH_PROVIDER=local requires VOICE_SIDECAR_URL");
    }
    return new LocalMmsSpeechProvider({
      baseUrl: env.VOICE_SIDECAR_URL,
      // Read-aloud stays available when ElevenLabs keys are present; the
      // sidecar itself never speaks.
      tts: env.ELEVENLABS_API_KEY
        ? new ElevenLabsSpeechProvider({
            apiKey: env.ELEVENLABS_API_KEY,
            voiceId: env.ELEVENLABS_TTS_VOICE_ID ?? "",
            modelId: env.ELEVENLABS_TTS_MODEL ?? "eleven_v3",
          })
        : undefined,
    });
  }

  return new FakeSpeechProvider();
}
