import type { Locale } from "@/packages/clinical-protocol";
import { silentWav } from "./fake";
import type {
  RealtimeSession,
  SpeakResult,
  SpeechProvider,
  TranscribeResult,
} from "./types";

export interface LocalVoiceConfig {
  /** Base URL of the Python sidecar (voice/), e.g. http://127.0.0.1:8090 */
  baseUrl: string;
  timeoutMs?: number;
  /**
   * The sidecar transcribes only — it has no TTS. When one is supplied
   * (ElevenLabs), question read-aloud keeps working in local mode.
   */
  tts?: Pick<SpeechProvider, "synthesize">;
}

/**
 * The self-hosted multilingual voice pipeline (voice/pipeline.py): a tiny
 * language-identification model picks eng / urd / pus from the clip, then
 * the matching MMS adapter transcribes it. CPU-only by design — the sidecar
 * owns the models, this provider only speaks HTTP to it.
 */
export class LocalMmsSpeechProvider implements SpeechProvider {
  readonly id = "local";
  private readonly timeoutMs: number;

  constructor(private readonly config: LocalVoiceConfig) {
    // A cold 1B-parameter model on a small CPU box needs close to a minute for
    // the first clip (weights page in from disk); warm clips take a few seconds.
    this.timeoutMs = config.timeoutMs ?? 120_000;
  }

  /** Live streaming is the vendor path; the local pipeline takes clips. */
  async createRealtimeSession(_args: { locale: Locale }): Promise<RealtimeSession> {
    return {
      provider: "fake",
      token: null,
      url: null,
      expiresInSeconds: 0,
      languageCode: "",
    };
  }

  async synthesize(args: { text: string; locale: Locale }): Promise<SpeakResult> {
    if (!this.config.tts) throw new Error("Local voice sidecar has no TTS provider");
    return this.config.tts.synthesize(args);
  }

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.config.baseUrl}/transcribe`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          audio_base_64: Buffer.from(args.audio).toString("base64"),
          content_type: args.contentType,
          ...(args.language ? { language: args.language } : {}),
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Voice sidecar failed (${response.status}): ${detail.slice(0, 200)}`);
      }

      const payload = (await response.json()) as { language?: string; text?: string };
      if (!payload.language || typeof payload.text !== "string") {
        throw new Error("Voice sidecar response did not contain language and text");
      }

      return { languageCode: payload.language, text: payload.text };
    } finally {
      clearTimeout(timer);
    }
  }
}
