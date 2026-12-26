import { describe, expect, it } from "vitest";
import {
  awaitsPayment,
  consultationFee,
  createPaymentProvider,
  paymentsOn,
} from "../index";

/**
 * The money lives in the payments package: the fee is read from the
 * environment with a demo default, and the fake provider stands in for a
 * hosted payment page in this environment (like SPEECH_PROVIDER=fake).
 */
describe("consultationFee", () => {
  it("defaults to the demo fee in PKR", () => {
    expect(consultationFee({})).toEqual({ amountMinor: 200000, currency: "PKR" });
  });

  it("reads an env override", () => {
    expect(
      consultationFee({ CONSULTATION_FEE_MINOR: "150000", PAYMENT_CURRENCY: "USD" }),
    ).toEqual({ amountMinor: 150000, currency: "USD" });
  });

  it("falls back to the default for a unusable amount", () => {
    expect(consultationFee({ CONSULTATION_FEE_MINOR: "nope" })).toEqual({
      amountMinor: 200000,
      currency: "PKR",
    });
    expect(consultationFee({ CONSULTATION_FEE_MINOR: "0" })).toEqual({
      amountMinor: 200000,
      currency: "PKR",
    });
    expect(consultationFee({ CONSULTATION_FEE_MINOR: "-500" })).toEqual({
      amountMinor: 200000,
      currency: "PKR",
    });
  });
});

describe("createPaymentProvider", () => {
  it("makes the fake provider when asked, and refuses one that does not exist", () => {
    expect(createPaymentProvider({ PAYMENT_PROVIDER: "fake" }).name).toBe("fake");
    expect(() => createPaymentProvider({ PAYMENT_PROVIDER: "stripe" })).toThrow(
      "PAYMENT_PROVIDER",
    );
  });

  it("mints references it can confirm, and refuses foreign ones", async () => {
    const provider = createPaymentProvider({ PAYMENT_PROVIDER: "fake" });
    const checkout = await provider.createCheckout({ amountMinor: 200000, currency: "PKR" });
    expect(checkout.reference.startsWith("fake_")).toBe(true);

    expect(await provider.confirm(checkout.reference)).toBe("succeeded");
    expect(await provider.confirm("a_reference_from_somewhere_else")).toBe("unknown");
  });
});

describe("the payment gate", () => {
  const ON = { PAYMENT_PROVIDER: "fake" };
  const due = { paymentDue: true, paidAt: null };

  it("is off unless a provider is set", () => {
    for (const value of [undefined, "", " ", "off", "OFF"]) {
      expect(paymentsOn({ PAYMENT_PROVIDER: value })).toBe(false);
    }
    expect(paymentsOn(ON)).toBe(true);
  });

  it("holds a visit only while payment is on, it is due and it is unpaid", () => {
    expect(awaitsPayment(due, ON)).toBe(true);
    expect(awaitsPayment(due, {})).toBe(false);
    expect(awaitsPayment({ ...due, paymentDue: false }, ON)).toBe(false);
    expect(awaitsPayment({ ...due, paidAt: new Date() }, ON)).toBe(false);
  });

  it("refuses a value it does not know, so a typo cannot pick a side", () => {
    for (const value of ["on", "true", "false", "0", "strpie"]) {
      expect(() => paymentsOn({ PAYMENT_PROVIDER: value })).toThrow("PAYMENT_PROVIDER");
      expect(() => awaitsPayment(due, { PAYMENT_PROVIDER: value })).toThrow();
    }
  });
});
