/**
 * The money side of an appointment: how much the consultation costs and how
 * that amount is collected. Kept in its own package so no route handler or
 * component ever talks to a payment provider directly (same rule as LLM and
 * speech in src/packages/README.md).
 */

export interface Fee {
  /** Whole minor units (paisa): 200000 = 2,000.00. Never a float. */
  amountMinor: number;
  currency: string;
}

export interface CheckoutInput {
  amountMinor: number;
  currency: string;
}

export type ConfirmOutcome = "succeeded" | "failed" | "unknown";

/**
 * A hosted payment page, abstracted: `createCheckout` opens one (returning
 * the reference the patient is sent to), `confirm` asks whether it settled.
 * Real PSPs land behind createPaymentProvider when a key exists.
 */
export interface PaymentProvider {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<{ reference: string }>;
  confirm(reference: string): Promise<ConfirmOutcome>;
}
