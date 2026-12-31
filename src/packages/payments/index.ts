import { FakePaymentProvider } from "./lib/fake";
import type { PaymentProvider } from "./lib/types";

export type { CheckoutInput, ConfirmOutcome, Fee, PaymentProvider } from "./lib/types";
export { consultationFee } from "./lib/fee";
export { FakePaymentProvider } from "./lib/fake";

type Env = Record<string, string | undefined>;

/** How long a booking keeps its time without being paid, counted from the booking. */
export const PAY_WITHIN_MS = 15 * 60 * 1000;

/**
 * Payment is asked for only once PAYMENT_PROVIDER is set. Unset, empty or "off" is
 * off. Anything unknown is refused, so a typo can never quietly pick a side.
 */
export function paymentsOn(env: Env = process.env): boolean {
  const value = (env.PAYMENT_PROVIDER ?? "").trim().toLowerCase();
  if (value === "" || value === "off") return false;
  if (value === "fake") return true;
  throw new Error('PAYMENT_PROVIDER must be "fake" or "off"');
}

/** One switch for the provider, like createSpeechProvider. Only the fake one exists. */
export function createPaymentProvider(env: Env = process.env): PaymentProvider {
  if (!paymentsOn(env)) throw new Error("PAYMENT_PROVIDER is off");
  return new FakePaymentProvider();
}

/**
 * The payment gate: nothing of the visit's content reaches the doctor while this is
 * true. A visit booked while payment was off owes nothing, so turning payment on
 * later never locks it.
 */
export function awaitsPayment(
  visit: { paymentDue: boolean; paidAt: Date | null },
  env: Env = process.env,
): boolean {
  return visit.paymentDue && visit.paidAt === null && paymentsOn(env);
}
