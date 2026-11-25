/**
 * The clinic is in Karachi. Servers run in whatever timezone their host uses
 * (the demo server is on UTC), so every date a doctor or patient reads is
 * formatted in this one zone and "today" means today in Karachi.
 */
export const CLINIC_TIME_ZONE = "Asia/Karachi";

/** `roman_ur` is a product locale, not a BCP-47 tag: Intl cannot parse it. */
function intlTag(locale: string): string {
  return locale === "roman_ur" ? "en-GB" : locale;
}

export function formatInClinicTime(value: string, locale = "en-GB"): string {
  return new Date(value).toLocaleString(intlTag(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
  });
}

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "YYYY-MM-DD" of the Karachi calendar day; sorts as text. */
export function clinicDayKey(value: string | Date): string {
  return dayFormat.format(new Date(value));
}

export function sameClinicDay(a: string | Date, b: string | Date): boolean {
  return clinicDayKey(a) === clinicDayKey(b);
}
