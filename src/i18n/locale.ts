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
