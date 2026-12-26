import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptString, encryptString, hashWithSessionSecret } from "../crypto";

const NAMES = [
  "DATA_MODE",
  "PHONE_ENCRYPTION_KEY",
  "SESSION_SECRET",
  "DEMO_PHONE_ENCRYPTION_KEY",
  "DEMO_SESSION_SECRET",
  "DEMO_DATABASE_URL",
] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const name of NAMES) saved[name] = process.env[name];
  process.env.PHONE_ENCRYPTION_KEY = "real-key-0123456789-abcdefghijklmnopqrstuv";
  process.env.SESSION_SECRET = "real-session-secret";
  process.env.DEMO_PHONE_ENCRYPTION_KEY = "demo-key-0123456789-abcdefghijklmnopqrstuv";
  process.env.DEMO_SESSION_SECRET = "demo-session-secret";
  process.env.DEMO_DATABASE_URL = "postgresql://demo-host/postgres";
  delete process.env.DATA_MODE;
});

afterEach(() => {
  for (const name of NAMES) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});

describe("encryption in demo mode", () => {
  it("uses the demo key, so real and demo data cannot be read with each other's key", () => {
    const real = encryptString("0300-1234567");
    process.env.DATA_MODE = "demo";
    const demo = encryptString("0300-1234567");

    expect(decryptString(demo)).toBe("0300-1234567");
    expect(() => decryptString(real)).toThrow();

    delete process.env.DATA_MODE;
    expect(decryptString(real)).toBe("0300-1234567");
    expect(() => decryptString(demo)).toThrow();
  });

  it("refuses to encrypt when the demo key is missing instead of using the real key", () => {
    process.env.DATA_MODE = "demo";
    delete process.env.DEMO_PHONE_ENCRYPTION_KEY;

    expect(() => encryptString("secret")).toThrow("DEMO_PHONE_ENCRYPTION_KEY");
  });

  it("keys the IP hash with the demo secret, and never with dev-only, in demo mode", () => {
    const real = hashWithSessionSecret("203.0.113.9");
    process.env.DATA_MODE = "demo";
    const demo = hashWithSessionSecret("203.0.113.9");
    expect(demo).not.toBe(real);

    delete process.env.DEMO_SESSION_SECRET;
    expect(() => hashWithSessionSecret("203.0.113.9")).toThrow("DEMO_SESSION_SECRET");
  });

  it("still keeps the existing real-mode behaviour", () => {
    expect(() => {
      delete process.env.PHONE_ENCRYPTION_KEY;
      encryptString("x");
    }).toThrow("PHONE_ENCRYPTION_KEY must be set to at least 32 characters");
  });
});
