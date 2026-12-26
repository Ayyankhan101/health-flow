import { FakePaymentProvider } from "./lib/fake";
import type { PaymentProvider } from "./lib/types";

export type {
  CheckoutInput,
  ConfirmOutcome,
  Fee,
  PaymentProvider,
} from "./lib/types";
export { consultationFee } from "./lib/fee";
export { FakePaymentProvider } from "./lib/fake";

type Env = Record<string, string | undefined>;

const requestedProvider = (env: Env) => (env.PAYMENT_PROVIDER ?? "").trim().toLowerCase();

/** Payment is asked for only once PAYMENT_PROVIDER is set; unset, empty or "off" is off. */
export function paymentsOn(env: Env = process.env): boolean {
  return !["", "off"].includes(requestedProvider(env));
}

/** One switch for the provider, like createSpeechProvider. Only the fake one exists. */
export function createPaymentProvider(env: Env = process.env): PaymentProvider {
  const requested = requestedProvider(env);
  if (requested !== "fake") {
    throw new Error(
      `PAYMENT_PROVIDER=${requested} is not implemented; only "fake" is available`,
    );
  }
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
