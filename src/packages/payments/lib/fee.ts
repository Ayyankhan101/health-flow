import type { Fee } from "./types";

/**
 * The consultation fee. Nothing in the system prices appointments yet, so it
 * is configuration: CONSULTATION_FEE_MINOR in minor units, with a demo
 * default (2,000.00 PKR) so the seeded environment has a price without a
 * migration. An unusable value falls back to the default rather than
 * blocking checkout.
 */
const DEFAULT_AMOUNT_MINOR = 200000;
const DEFAULT_CURRENCY = "PKR";

export function consultationFee(env: Record<string, string | undefined> = process.env): Fee {
  const parsed = env.CONSULTATION_FEE_MINOR === undefined ? NaN : Number(env.CONSULTATION_FEE_MINOR);
  const amountMinor = Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_AMOUNT_MINOR;
  const currency = env.PAYMENT_CURRENCY || DEFAULT_CURRENCY;
  return { amountMinor, currency };
}
