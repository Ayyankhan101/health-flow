import type { Locale } from "@/packages/clinical-protocol";
import { STT_LANGUAGE_CODE, TTS_LANGUAGE_CODE } from "./languages";
import type {
  ElevenLabsConfig,
  RealtimeSession,
  SpeakResult,
  SpeechProvider,
  TranscribeResult,
} from "./types";

const REALTIME_MODEL = "scribe_v2_realtime";
const AUDIO_FORMAT = "pcm_16000";

export class ElevenLabsSpeechProvider implements SpeechProvider {
  readonly id = "elevenlabs";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly socketBase: string;

  constructor(private readonly config: ElevenLabsConfig) {
    this.baseUrl = config.baseUrl ?? "https://api.elevenlabs.io";
    this.socketBase = this.baseUrl.replace(/^http/, "ws");
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  async createRealtimeSession(args: { locale: Locale }): Promise<RealtimeSession> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/single-use-token/realtime_scribe`, {
        method: "POST",
        headers: {
          "xi-api-key": this.config.apiKey,
          "content-type": "application/json",
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`ElevenLabs token request failed (${response.status}): ${detail.slice(0, 200)}`);
      }

      const payload = (await response.json()) as { token?: string };
      if (!payload.token) {
        throw new Error("ElevenLabs token response did not contain a token");
      }

      const languageCode = STT_LANGUAGE_CODE[args.locale];
      const params = new URLSearchParams({
        model_id: REALTIME_MODEL,
        language_code: languageCode,
        audio_format: AUDIO_FORMAT,
        token: payload.token,
      });

      return {
        provider: "elevenlabs",
        token: payload.token,
        url: `${this.socketBase}/v1/speech-to-text/realtime?${params.toString()}`,
        expiresInSeconds: 900,
        languageCode,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async synthesize(args: { text: string; locale: Locale }): Promise<SpeakResult> {
    if (!this.config.voiceId) {
      throw new Error("ELEVENLABS_TTS_VOICE_ID is not configured");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(
        `${this.baseUrl}/v1/text-to-speech/${this.config.voiceId}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "xi-api-key": this.config.apiKey,
            "content-type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            model_id: this.config.modelId,
            text: args.text,
            language_code: TTS_LANGUAGE_CODE[args.locale],
          }),
        },
      );

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`ElevenLabs speech request failed (${response.status}): ${detail.slice(0, 200)}`);
      }

      const audio = new Uint8Array(await response.arrayBuffer());
      return {
        audio,
        contentType: response.headers.get("content-type") ?? "audio/mpeg",
      };
    } finally {
      clearTimeout(timer);
    }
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
