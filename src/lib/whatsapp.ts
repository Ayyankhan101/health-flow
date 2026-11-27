/**
 * A `wa.me` link that opens WhatsApp with a message already written to the
 * patient's own number: one tap by clinic staff, no copy and paste. Numbers
 * are normalised to international form for Pakistan (the clinic types them
 * the way people write them: 0300…, +92 300…, 0092…). Returns null when
 * there is no plausible number, so the UI never offers a dead button.
 */
export function whatsappShareUrl(
  phone: string | null | undefined,
  message: string,
): string | null {
  const digits = (phone ?? "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.length === 0 || /\D/.test(digits)) return null;

  let international = digits;
  if (international.startsWith("00")) international = international.slice(2);
  else if (international.startsWith("0")) international = `92${international.slice(1)}`;

  if (!/^92\d{10}$/.test(international)) return null;

  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}
