import type { Locale } from "@/packages/clinical-protocol";
import { STT_LANGUAGE_CODE } from "./languages";
import type { RealtimeSession, SpeakResult, SpeechProvider, TranscribeResult } from "./types";

/** A valid 16-bit PCM mono WAV of near-silence, so <audio> can play it. */
export function silentWav(durationMs = 150, sampleRate = 16_000): Uint8Array {
  const samples = Math.floor((durationMs / 1000) * sampleRate);
  const dataSize = samples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  return new Uint8Array(buffer);
}

export class FakeSpeechProvider implements SpeechProvider {
  readonly id = "fake";

  async createRealtimeSession(args: { locale: Locale }): Promise<RealtimeSession> {
    return {
      provider: "fake",
      token: null,
      url: null,
      expiresInSeconds: 0,
      languageCode: STT_LANGUAGE_CODE[args.locale],
    };
  }

  async synthesize(_args?: { text: string; locale: Locale }): Promise<SpeakResult> {
    return { audio: silentWav(), contentType: "audio/wav" };
  }

  async transcribe(_args: { audio: Uint8Array; contentType: string }): Promise<TranscribeResult> {
    return { languageCode: "eng", text: "mock transcript" };
  }
}
