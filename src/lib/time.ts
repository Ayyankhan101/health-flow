/**
 * The clinic is in Karachi. Servers run in whatever timezone their host uses
 * (the demo server is on UTC), so every date a doctor or patient reads is
 * formatted in this one zone and "today" means today in Karachi.
 */
export const CLINIC_TIME_ZONE = "Asia/Karachi";

/**
 * `roman_ur` is a product locale, not a BCP-47 tag: Intl cannot parse it. Pashto
 * without a country means Afghanistan's, which counts days in another calendar.
 */
function intlTag(locale: string): string {
  if (locale === "roman_ur") return "en-GB";
  return locale === "ps" ? "ps-PK" : locale;
}

export function formatInClinicTime(value: string, locale = "en-GB"): string {
  return new Date(value).toLocaleString(intlTag(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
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

/** A day key as an instant in the middle of that Karachi day. */
function noonOf(dayKey: string): Date {
  return new Date(`${dayKey}T12:00:00+05:00`);
}

/** A day typed into the address bar: kept only when it is a real "YYYY-MM-DD". */
export function clinicDay(value: string | string[] | undefined): string | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const noon = noonOf(value);
  return !Number.isNaN(noon.getTime()) && clinicDayKey(noon) === value
    ? value
    : undefined;
}

export function addClinicDays(dayKey: string, days: number): string {
  return clinicDayKey(new Date(noonOf(dayKey).getTime() + days * 86_400_000));
}

export function formatClinicDay(
  dayKey: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return noonOf(dayKey).toLocaleDateString(intlTag(locale), {
    ...options,
    timeZone: CLINIC_TIME_ZONE,
  });
}

export function clinicClock(value: string | Date, locale = "en-GB"): string {
  return new Date(value).toLocaleTimeString(intlTag(locale === "en" ? "en-GB" : locale), {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: CLINIC_TIME_ZONE,
  });
}
