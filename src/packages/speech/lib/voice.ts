import type { Locale } from "@/packages/clinical-protocol";

/** Reads a question to the patient. It never hears or speaks an answer. */
export interface QuestionVoice {
  readonly id: string;
  /** An MP3 of the text. Roman Urdu is written for the eye: give its Urdu text. */
  speak(args: { text: string; locale: Locale }): Promise<Uint8Array>;
}

const URDU = { language: "ur-PK", name: "ur-PK-UzmaNeural" };
const AZURE_VOICE: Record<Locale, { language: string; name: string }> = {
  en: { language: "en-IN", name: "en-IN-NeerjaNeural" },
  ur: URDU,
  roman_ur: URDU,
  ps: { language: "ps-AF", name: "ps-AF-LatifaNeural" },
};

const XML_ENTITY: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};
const escapeXml = (text: string) => text.replace(/[&<>"']/g, (sign) => XML_ENTITY[sign]!);

/** Azure text to speech, with the key of the listening service. */
class AzureQuestionVoice implements QuestionVoice {
  readonly id = "azure";

  constructor(
    private readonly apiKey: string,
    private readonly region: string,
  ) {}

  async speak({ text, locale }: { text: string; locale: Locale }): Promise<Uint8Array> {
    const { language, name } = AZURE_VOICE[locale];
    const response = await fetch(
      `https://${this.region}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": this.apiKey,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
          "User-Agent": "question-voice",
        },
        signal: AbortSignal.timeout(10_000),
        body: `<speak version="1.0" xml:lang="${language}"><voice name="${name}">${escapeXml(text)}</voice></speak>`,
      },
    );
    if (!response.ok) throw new Error(`Azure voice failed (${response.status})`);
    const clip = new Uint8Array(await response.arrayBuffer());
    if (clip.length === 0) throw new Error("Azure voice returned no sound");
    return clip;
  }
}

/** Keeps development and tests offline: about four seconds of silence. */
export class FakeQuestionVoice implements QuestionVoice {
  readonly id = "fake";

  async speak(_args: { text: string; locale: Locale }): Promise<Uint8Array> {
    // One frame is 24 ms of MP3 at 24 kHz, 48 kbit/s, mono: a header, then nothing.
    const frame = 144;
    const clip = new Uint8Array(frame * 170);
    for (let start = 0; start < clip.length; start += frame) {
      clip.set([0xff, 0xf3, 0x64, 0xc0], start);
    }
    return clip;
  }
}

/**
 * The voice that goes with the listening service, or null when there is none: the
 * page then shows questions as text only. It never throws, because a page asks.
 */
export function createQuestionVoice(
  env: Record<string, string | undefined> = process.env,
): QuestionVoice | null {
  const requested = env.SPEECH_PROVIDER?.trim().toLowerCase();
  if (requested === "fake") return new FakeQuestionVoice();
  if (requested !== "azure") return null;
  const apiKey = env.AZURE_SPEECH_KEY?.trim();
  const region = /^https:\/\/([a-z0-9]+)\.api\.cognitive\.microsoft\.com(?:\/|$)/i.exec(
    env.AZURE_SPEECH_ENDPOINT?.trim() ?? "",
  )?.[1];
  return apiKey && region ? new AzureQuestionVoice(apiKey, region) : null;
}
