import { describe, expect, it } from "vitest";
import { whatsappShareUrl } from "@/lib/whatsapp";

const MESSAGE = "Open this: https://x.test/i/abc";
const TEXT = encodeURIComponent(MESSAGE);

describe("whatsappShareUrl", () => {
  it("turns a local Pakistani mobile number into an international wa.me link", () => {
    expect(whatsappShareUrl("0300 1234567", MESSAGE)).toBe(
      `https://wa.me/923001234567?text=${TEXT}`,
    );
    expect(whatsappShareUrl("0300-1234567", MESSAGE)).toBe(
      `https://wa.me/923001234567?text=${TEXT}`,
    );
  });

  it("accepts +92, 0092 and bare 92 prefixes", () => {
    for (const phone of ["+92 300 1234567", "0092-300-1234567", "923001234567"]) {
      expect(whatsappShareUrl(phone, MESSAGE), phone).toBe(
        `https://wa.me/923001234567?text=${TEXT}`,
      );
    }
  });

  it("returns null when there is no usable number, rather than a dead link", () => {
    expect(whatsappShareUrl(undefined, MESSAGE)).toBeNull();
    expect(whatsappShareUrl("", MESSAGE)).toBeNull();
    expect(whatsappShareUrl("12345", MESSAGE)).toBeNull();
    expect(whatsappShareUrl("not a number", MESSAGE)).toBeNull();
  });
});
