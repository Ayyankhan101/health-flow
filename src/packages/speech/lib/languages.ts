import type { Locale } from "@/packages/clinical-protocol";

/** Speech-to-text takes ISO 639-3 codes. Roman Urdu is spoken Urdu. */
export const STT_LANGUAGE_CODE: Record<Locale, string> = {
  en: "eng",
  ur: "urd",
  roman_ur: "urd",
  ps: "pus",
};
