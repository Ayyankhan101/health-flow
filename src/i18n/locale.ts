import { LOCALES, type Locale } from "@/packages/clinical-protocol";

/**
 * Validates a `?lang=` query value against the four supported locales. Any
 * missing or unexpected value falls back to English, so a hand-edited URL can
 * never render a half-translated screen.
 */
export function resolveLocale(raw: unknown): Locale {
  if (typeof raw === "string" && (LOCALES as readonly string[]).includes(raw)) {
    return raw as Locale;
  }
  return "en";
}

/**
 * The language a page was written in, from the `lang` of its document: the layout sets it
 * from the person's choice. For a screen that cannot ask the server, such as one shown after
 * a failure. Roman Urdu has no language tag of its own, so it is Urdu in Latin letters.
 */
export function localeOfPage(lang: string | null | undefined): Locale {
  return lang === "ur-Latn" ? "roman_ur" : resolveLocale(lang);
}
