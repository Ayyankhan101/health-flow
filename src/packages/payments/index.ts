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

/**
 * One switch for the provider, like createSpeechProvider: the fake one runs
 * everywhere until a real key exists (PAYMENT_PROVIDER=…).
 */
export function createPaymentProvider(
  env: Record<string, string | undefined> = process.env,
): PaymentProvider {
  const requested = (env.PAYMENT_PROVIDER ?? "fake").toLowerCase();

  if (requested !== "fake") {
    throw new Error(`PAYMENT_PROVIDER=${requested} is not implemented; only "fake" is available`);
  }

  return new FakePaymentProvider();
}
