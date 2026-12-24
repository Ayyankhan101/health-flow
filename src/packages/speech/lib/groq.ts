import type { ElevenLabsConfig, SpeechProvider, TranscribeResult } from "./types";

// Whisper takes two-letter codes; the app speaks ISO 639-3.
const WHISPER_CODE: Record<string, string> = { eng: "en", urd: "ur", pus: "ps" };

// Groq reads the format from the file name. Browsers record webm or mp4.
const EXTENSION: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/mpeg": "mp3",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
};

export class GroqSpeechProvider implements SpeechProvider {
  readonly id = "groq";

  constructor(private readonly config: ElevenLabsConfig) {}

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult> {
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(args.audio)], { type: args.contentType }),
      `answer.${EXTENSION[args.contentType] ?? "webm"}`,
    );
    form.append("model", "whisper-large-v3");
    form.append("response_format", "json");
    const code = args.language ? WHISPER_CODE[args.language] : undefined;
    if (code) form.append("language", code);

    const response = await fetch(
      `${this.config.baseUrl ?? "https://api.groq.com"}/openai/v1/audio/transcriptions`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${this.config.apiKey}` },
        signal: AbortSignal.timeout(this.config.timeoutMs ?? 55_000), // the route allows 60s
        body: form,
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Groq transcription failed (${response.status}): ${detail.slice(0, 200)}`);
    }

    const payload = (await response.json()) as { text?: string };
    if (typeof payload.text !== "string") {
      throw new Error("Groq transcription response did not contain text");
    }

    return { languageCode: args.language ?? "eng", text: payload.text.trim() };
  }
}
