export interface EmergencyDialLink {
  label: string;
  dial: string;
}

const EASTERN_ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function toWesternDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (digit) => {
    const eastern = EASTERN_ARABIC_DIGITS.indexOf(digit);
    return String(eastern >= 0 ? eastern : EXTENDED_ARABIC_DIGITS.indexOf(digit));
  });
}

/**
 * Turns a localised numbers line such as "Rescue 1122 · Edhi 115" into one
 * tap-to-call link per service. A patient in an emergency should not have to
 * read a number and type it; the label keeps the locale's own digits while the
 * dial string is always Western digits so `tel:` works.
 */
export function emergencyDialLinks(numbers: string): EmergencyDialLink[] {
  return numbers
    .split("·")
    .map((segment) => segment.trim())
    .flatMap((label) => {
      const dial = /\d{3,}/.exec(toWesternDigits(label))?.[0];
      return dial ? [{ label, dial }] : [];
    });
}
