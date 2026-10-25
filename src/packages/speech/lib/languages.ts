import type { Locale } from "@/packages/clinical-protocol";

/** ElevenLabs Scribe accepts ISO 639-3 codes. Roman Urdu is spoken Urdu. */
export const STT_LANGUAGE_CODE: Record<Locale, string> = {
  en: "eng",
  ur: "urd",
  roman_ur: "urd",
  ps: "pus",
};

/** Eleven v3 accepts ISO 639-1 codes. Roman Urdu is spoken Urdu. */
export const TTS_LANGUAGE_CODE: Record<Locale, string> = {
  en: "en",
  ur: "ur",
  roman_ur: "ur",
  ps: "ps",
};

export const PASHTTO_VOICE_FLAG_NOTE =
  "Pashto voice stays behind a clinic flag until it passes the accuracy check on consented recordings.";
