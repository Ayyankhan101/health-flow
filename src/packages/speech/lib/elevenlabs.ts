import type { ElevenLabsConfig, SpeechProvider, TranscribeResult } from "./types";

export class ElevenLabsSpeechProvider implements SpeechProvider {
  readonly id = "elevenlabs";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ElevenLabsConfig) {
    this.baseUrl = config.baseUrl ?? "https://api.elevenlabs.io";
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
  }): Promise<TranscribeResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      // Scribe file API with no language_code: the model detects the
      // language itself, same contract as the local sidecar.
      const form = new FormData();
      form.append(
        "file",
        new Blob([args.audio.buffer.slice(args.audio.byteOffset, args.audio.byteOffset + args.audio.byteLength) as ArrayBuffer], {
          type: args.contentType,
        }),
        "answer.clip",
      );
      form.append("model_id", "scribe_v1");
      form.append("tag_audio_events", "false");

      const response = await fetch(`${this.baseUrl}/v1/speech-to-text`, {
        method: "POST",
        headers: { "xi-api-key": this.config.apiKey },
        signal: controller.signal,
        body: form,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`ElevenLabs transcription failed (${response.status}): ${detail.slice(0, 200)}`);
      }

      const payload = (await response.json()) as { language_code?: string; text?: string };
      if (!payload.language_code || typeof payload.text !== "string") {
        throw new Error("ElevenLabs transcription response did not contain language and text");
      }

      return { languageCode: payload.language_code, text: payload.text };
    } finally {
      clearTimeout(timer);
    }
  }
}
