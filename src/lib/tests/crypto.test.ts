import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const scrypt = vi.hoisted(() => ({ calls: 0 }));
vi.mock("node:crypto", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:crypto")>();
  return {
    ...real,
    scryptSync: (...args: Parameters<typeof real.scryptSync>) => {
      scrypt.calls += 1;
      return real.scryptSync(...args);
    },
  };
});

import { contactIndex, decryptString, encryptString } from "../crypto";

const KEY = "unit-test-key-0123456789-abcdefghijklmnop";
const OTHER_KEY = "another-test-key-9876543210-zyxwvutsrqpo";
/** Made by the code before the key was cached, so stored data stays readable. */
const PINNED =
  "v1:MpI8jTQ_nuOs2KIz:Ut6syYO0pwDGEwv12YKc1w:-_SVgopBsO2mFfiu_i2-N8nvGkvfbrCkmJye8qc";

const original = process.env.PHONE_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.PHONE_ENCRYPTION_KEY = KEY;
});

afterEach(() => {
  if (original === undefined) delete process.env.PHONE_ENCRYPTION_KEY;
  else process.env.PHONE_ENCRYPTION_KEY = original;
});

describe("encryptString and decryptString", () => {
  it("round-trips text", () => {
    expect(decryptString(encryptString("Chest clear."))).toBe("Chest clear.");
  });

  it("still reads text stored before the key was cached", () => {
    expect(decryptString(PINNED)).toBe("Chest clear. Return if worse.");
  });

  it("derives the key once however many times it is used", () => {
    scrypt.calls = 0;
    for (let i = 0; i < 20; i += 1) decryptString(encryptString(`entry ${i}`));
    expect(scrypt.calls).toBeLessThanOrEqual(1);
  });

  it("uses the new key as soon as the secret changes", () => {
    const stored = encryptString("private");
    process.env.PHONE_ENCRYPTION_KEY = OTHER_KEY;
    expect(() => decryptString(stored)).toThrow();
    process.env.PHONE_ENCRYPTION_KEY = KEY;
    expect(decryptString(stored)).toBe("private");
  });

  it("refuses a short secret", () => {
    process.env.PHONE_ENCRYPTION_KEY = "too short";
    expect(() => encryptString("x")).toThrow("at least 32 characters");
  });

  it("round-trips an empty text", () => {
    expect(decryptString(encryptString(""))).toBe("");
  });

  it("refuses a text that was changed or cut short", () => {
    const stored = encryptString("private");
    expect(() => decryptString(stored.slice(0, stored.lastIndexOf(":")))).toThrow();
    expect(() => decryptString(`${stored}AA`)).toThrow();
  });
});

describe("contactIndex", () => {
  it("is the same every time for one contact and one key, and hides the contact", () => {
    const index = contactIndex("person@example.test");
    expect(contactIndex("person@example.test")).toBe(index);
    expect(contactIndex("other@example.test")).not.toBe(index);
    expect(index).toMatch(/^[0-9a-f]{64}$/);
  });

  it("depends on the encryption key", () => {
    const index = contactIndex("person@example.test");
    process.env.PHONE_ENCRYPTION_KEY = OTHER_KEY;
    expect(contactIndex("person@example.test")).not.toBe(index);
  });
});
