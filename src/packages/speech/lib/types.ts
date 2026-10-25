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

export interface SpeechProvider {
  readonly id: string;
  /** Mints a short-lived credential the browser uses to stream audio directly. */
  createRealtimeSession(args: { locale: Locale }): Promise<RealtimeSession>;
  synthesize(args: { text: string; locale: Locale }): Promise<SpeakResult>;
}

export interface ElevenLabsConfig {
  apiKey: string;
  voiceId: string;
  modelId: string;
  baseUrl?: string;
  timeoutMs?: number;
}
