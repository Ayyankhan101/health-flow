import { ElevenLabsSpeechProvider } from "./lib/elevenlabs";
import { FakeSpeechProvider, silentWav } from "./lib/fake";
import type { SpeechProvider } from "./lib/types";

export type {
  ElevenLabsConfig,
  RealtimeSession,
  SpeakResult,
  SpeechProvider,
} from "./lib/types";
export {
  PASHTTO_VOICE_FLAG_NOTE,
  STT_LANGUAGE_CODE,
  TTS_LANGUAGE_CODE,
} from "./lib/languages";
export { FakeSpeechProvider, silentWav } from "./lib/fake";
export { ElevenLabsSpeechProvider } from "./lib/elevenlabs";

export function createSpeechProvider(env: NodeJS.ProcessEnv = process.env): SpeechProvider {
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

  return new FakeSpeechProvider();
}
