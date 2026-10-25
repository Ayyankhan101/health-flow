import type { Locale } from "@/packages/clinical-protocol";
import { STT_LANGUAGE_CODE, TTS_LANGUAGE_CODE } from "./languages";
import type {
  ElevenLabsConfig,
  RealtimeSession,
  SpeakResult,
  SpeechProvider,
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
}
