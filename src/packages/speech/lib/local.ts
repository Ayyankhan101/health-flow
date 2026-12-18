import type { SpeechProvider, TranscribeResult } from "./types";

export interface LocalVoiceConfig {
  /** Base URL of the Python sidecar (voice/), e.g. http://127.0.0.1:8090 */
  baseUrl: string;
  timeoutMs?: number;
}

/**
 * The self-hosted multilingual voice pipeline (voice/pipeline.py): a tiny
 * language-identification model picks eng / urd / pus from the clip, then
 * the matching MMS adapter transcribes it. CPU-only by design: the sidecar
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

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.config.baseUrl.replace(/\/+$/, "")}/transcribe`, {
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
