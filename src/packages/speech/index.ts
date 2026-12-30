import { AzureSpeechProvider } from "./lib/azure";
import { ElevenLabsSpeechProvider } from "./lib/elevenlabs";
import { FakeSpeechProvider } from "./lib/fake";
import { GroqSpeechProvider } from "./lib/groq";
import { LocalMmsSpeechProvider } from "./lib/local";
import type { SpeechProvider } from "./lib/types";

export type { ElevenLabsConfig, SpeechProvider, TranscribeResult } from "./lib/types";
export type { LocalVoiceConfig } from "./lib/local";
export type { AzureSpeechConfig } from "./lib/azure";
export { STT_LANGUAGE_CODE } from "./lib/languages";
export { FakeSpeechProvider } from "./lib/fake";
export { ElevenLabsSpeechProvider } from "./lib/elevenlabs";
export { LocalMmsSpeechProvider } from "./lib/local";
export { GroqSpeechProvider } from "./lib/groq";
export { AzureSpeechProvider } from "./lib/azure";
export { createQuestionVoice, FakeQuestionVoice } from "./lib/voice";
export type { QuestionVoice } from "./lib/voice";

export function createSpeechProvider(
  env: Record<string, string | undefined> = process.env,
): SpeechProvider {
  const requested = (env.SPEECH_PROVIDER?.trim() || "fake").toLowerCase();

  if (requested === "azure") {
    const apiKey = env.AZURE_SPEECH_KEY?.trim();
    const endpoint = env.AZURE_SPEECH_ENDPOINT?.trim();
    if (!apiKey || !endpoint) {
      throw new Error(
        "SPEECH_PROVIDER=azure requires AZURE_SPEECH_KEY and AZURE_SPEECH_ENDPOINT",
      );
    }
    return new AzureSpeechProvider({ apiKey, endpoint });
  }

  if (requested === "elevenlabs") {
    const apiKey = env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("SPEECH_PROVIDER=elevenlabs requires ELEVENLABS_API_KEY");
    }
    return new ElevenLabsSpeechProvider({ apiKey });
  }

  if (requested === "groq") {
    const apiKey = env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("SPEECH_PROVIDER=groq requires GROQ_API_KEY");
    }
    return new GroqSpeechProvider({ apiKey });
  }

  if (requested === "local") {
    if (!env.VOICE_SIDECAR_URL) {
      throw new Error("SPEECH_PROVIDER=local requires VOICE_SIDECAR_URL");
    }
    return new LocalMmsSpeechProvider({ baseUrl: env.VOICE_SIDECAR_URL });
  }

  // A typo must not put canned words in a patient's mouth.
  if (requested !== "fake") throw new Error(`Unknown SPEECH_PROVIDER: ${requested}`);
  return new FakeSpeechProvider();
}
