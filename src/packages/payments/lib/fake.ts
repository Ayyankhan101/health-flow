import { randomBytes } from "node:crypto";
import type { CheckoutInput, ConfirmOutcome, PaymentProvider } from "./types";

/**
 * The stand-in for a hosted payment page in this environment — the same
 * posture as the fake speech provider (PRODUCT.md: deterministic fakes in
 * development). It approves references it minted and refuses anything else,
 * so a reference from a different provider can never be settled here.
 */
export class FakePaymentProvider implements PaymentProvider {
  readonly name = "fake";

  async createCheckout(_input: CheckoutInput): Promise<{ reference: string }> {
    return { reference: `fake_${randomBytes(16).toString("hex")}` };
  }

  async confirm(reference: string): Promise<ConfirmOutcome> {
    return reference.startsWith("fake_") && reference.length > "fake_".length
      ? "succeeded"
      : "unknown";
  }
}
