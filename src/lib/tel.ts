/**
 * A `tel:` link for a phone number as a clinic writes it ("021-111-222-333",
 * "+92 21 3456 7890"). Returns null when there is nothing dialable, so the UI
 * never shows a button that goes nowhere.
 */
export function dialHref(phone: string | null | undefined): string | null {
  const cleaned = (phone ?? "").replace(/[^\d+]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 7) return null;
  return `tel:${cleaned}`;
}
