import { describe, expect, it } from "vitest";
import { consultationFee, createPaymentProvider } from "../index";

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
  it("uses the fake provider by default", () => {
    const provider = createPaymentProvider({});
    expect(provider.name).toBe("fake");
  });

  it("mints references it can confirm, and refuses foreign ones", async () => {
    const provider = createPaymentProvider({});
    const checkout = await provider.createCheckout({ amountMinor: 200000, currency: "PKR" });
    expect(checkout.reference.startsWith("fake_")).toBe(true);

    expect(await provider.confirm(checkout.reference)).toBe("succeeded");
    expect(await provider.confirm("a_reference_from_somewhere_else")).toBe("unknown");
  });
});
