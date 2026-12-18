/** A clip turned into text with automatic language detection (eng / urd / pus). */
export interface TranscribeResult {
  languageCode: string;
  text: string;
}

export interface SpeechProvider {
  readonly id: string;
  /**
   * Turns a recorded clip into text. `language` (ISO 639-3: eng, urd, pus)
   * is the patient's chosen language; a provider may use it to skip language
   * detection. Without it the language is detected, not assumed.
   */
  transcribe(args: {
    audio: Uint8Array;
    contentType: string;
    language?: string;
  }): Promise<TranscribeResult>;
}

export interface ElevenLabsConfig {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
}
