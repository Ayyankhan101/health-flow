import type { ElevenLabsConfig, SpeechProvider, TranscribeResult } from "./types";

export class ElevenLabsSpeechProvider implements SpeechProvider {
  readonly id = "elevenlabs";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ElevenLabsConfig) {
    this.baseUrl = config.baseUrl ?? "https://api.elevenlabs.io";
    this.timeoutMs = config.timeoutMs ?? 55_000; // clips run up to two minutes; the route allows 60s
  }

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      // The patient's chosen language keeps Urdu from being read as Hindi, or
      // Pashto as Persian. Without it the model detects the language itself.
      const form = new FormData();
      form.append(
        "file",
        new Blob([args.audio.buffer.slice(args.audio.byteOffset, args.audio.byteOffset + args.audio.byteLength) as ArrayBuffer], {
          type: args.contentType,
        }),
        "answer.clip",
      );
      form.append("model_id", "scribe_v3");
      if (args.language) form.append("language_code", args.language);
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
