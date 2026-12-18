import type { SpeechProvider, TranscribeResult } from "./types";

/** Keeps development and tests offline and deterministic. */
export class FakeSpeechProvider implements SpeechProvider {
  readonly id = "fake";

  async transcribe(_args: { audio: Uint8Array; contentType: string }): Promise<TranscribeResult> {
    return { languageCode: "eng", text: "mock transcript" };
  }
}
