import type { SpeechProvider, TranscribeResult } from "./types";

export interface AzureSpeechConfig {
  apiKey: string;
  /** The "Endpoint" value of the Azure Speech resource; only its origin is used. */
  endpoint: string;
  timeoutMs?: number;
}

// Azure takes locales; the app speaks ISO 639-3. It lists no Pakistan variants.
const AZURE_LOCALE: Record<string, string> = { eng: "en-IN", urd: "ur-IN", pus: "ps-AF" };

/** Azure Speech "fast transcription": one clip in, its whole text out. */
export class AzureSpeechProvider implements SpeechProvider {
  readonly id = "azure";
  private readonly url: string;

  constructor(private readonly config: AzureSpeechConfig) {
    if (!URL.canParse(config.endpoint) || !config.endpoint.trim().startsWith("https://")) {
      throw new Error("AZURE_SPEECH_ENDPOINT must start with https://");
    }
    this.url = `${new URL(config.endpoint).origin}/speechtotext/transcriptions:transcribe?api-version=2025-10-15`;
  }

  async transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult> {
    const locale = args.language ? AZURE_LOCALE[args.language] : undefined;
    const form = new FormData();
    form.append(
      "audio",
      new Blob([new Uint8Array(args.audio)], { type: args.contentType }),
      "answer",
    );
    form.append(
      "definition",
      JSON.stringify({
        ...(locale ? { locales: [locale] } : {}),
        // The default masks words with asterisks; the doctor needs them as spoken.
        profanityFilterMode: "None",
      }),
    );

    const response = await fetch(this.url, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": this.config.apiKey },
      signal: AbortSignal.timeout(this.config.timeoutMs ?? 55_000), // the route allows 60s
      body: form,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Azure transcription failed (${response.status}): ${detail.slice(0, 200)}`,
      );
    }

    const payload = (await response.json()) as { combinedPhrases?: { text?: string }[] };
    if (!Array.isArray(payload.combinedPhrases)) {
      throw new Error("Azure transcription response did not contain text");
    }

    return {
      languageCode: args.language ?? "eng",
      text: (payload.combinedPhrases[0]?.text ?? "").trim(),
    };
  }
}
