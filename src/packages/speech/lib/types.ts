import type { Locale } from "@/packages/clinical-protocol";

export interface RealtimeSession {
  provider: "fake" | "elevenlabs";
  token: string | null;
  url: string | null;
  expiresInSeconds: number;
  languageCode: string;
}

export interface SpeakResult {
  audio: Uint8Array;
  contentType: string;
}

/** A clip turned into text with automatic language detection (eng / urd / pus). */
export interface TranscribeResult {
  languageCode: string;
  text: string;
}

export interface SpeechProvider {
  readonly id: string;
  /** Mints a short-lived credential the browser uses to stream audio directly. */
  createRealtimeSession(args: { locale: Locale }): Promise<RealtimeSession>;
  synthesize(args: { text: string; locale: Locale }): Promise<SpeakResult>;
  /**
   * Turns a recorded answer clip into text. `language` (ISO 639-3: eng, urd, pus)
   * is the patient's chosen interview language; a provider may use it to skip
   * language detection. Without it the language is detected, not assumed.
   */
  transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult>;
}

export interface ElevenLabsConfig {
  apiKey: string;
  voiceId: string;
  modelId: string;
  baseUrl?: string;
  timeoutMs?: number;
}
