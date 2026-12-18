import { describe, expect, it } from "vitest";
import {
  CONSENT_VERSION,
  SESSION_IDLE_MS,
  SESSION_MAX_MS,
  canPractise,
  createToken,
  hashPassword,
  hashToken,
  homePathFor,
  isExpired,
  isStrongEnoughPassword,
  normalizeEmail,
  normalizeMobile,
  sessionExpiry,
  verifyPassword,
} from "../index";

describe("passwords", () => {
  it("verifies the correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("correct horse battery stapl", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    const first = await hashPassword("same password twice");
    const second = await hashPassword("same password twice");
    expect(first).not.toBe(second);
    expect(first.startsWith("scrypt$")).toBe(true);
  });

  it("rejects a malformed stored hash instead of throwing", async () => {
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
  });

  it("enforces a minimum password length", () => {
    expect(isStrongEnoughPassword("short")).toBe(false);
    expect(isStrongEnoughPassword("twelve-chars")).toBe(true);
  });
});

describe("tokens", () => {
  it("creates 256-bit url-safe tokens that differ every time", () => {
    const tokens = new Set(Array.from({ length: 25 }, () => createToken()));
    expect(tokens.size).toBe(25);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });

  it("hashes deterministically and never returns the token itself", () => {
    const token = createToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken(token)).not.toContain(token);
  });

  it("ends a session after 30 idle minutes", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(SESSION_IDLE_MS).toBe(30 * 60 * 1000);
    expect(sessionExpiry(now, now).getTime() - now.getTime()).toBe(SESSION_IDLE_MS);
    expect(isExpired(new Date("2025-12-31T23:59:59.000Z"), now)).toBe(true);
    expect(isExpired(new Date("2026-01-01T00:00:01.000Z"), now)).toBe(false);
  });

  it("never extends a session past its absolute limit", () => {
    const signedIn = new Date("2026-01-01T00:00:00.000Z");
    const nearTheEnd = new Date(signedIn.getTime() + SESSION_MAX_MS - 60_000);
    expect(sessionExpiry(nearTheEnd, signedIn).getTime()).toBe(
      signedIn.getTime() + SESSION_MAX_MS,
    );
  });

  it("normalises e-mail addresses for lookup", () => {
    expect(normalizeEmail("  Doctor@Clinic.PK ")).toBe("doctor@clinic.pk");
  });

  it("normalises Pakistani mobile numbers to one form", () => {
    expect(normalizeMobile("0300 123-4567")).toBe("+923001234567");
    expect(normalizeMobile("+92 300 1234567")).toBe("+923001234567");
    expect(normalizeMobile("00923001234567")).toBe("+923001234567");
    expect(normalizeMobile("12345")).toBeNull();
    expect(normalizeMobile("not a number")).toBeNull();
  });
});

describe("access rules", () => {
  it("lets only an approved doctor practise", () => {
    expect(canPractise({ role: "doctor", verification: "approved" })).toBe(true);
    for (const verification of ["pending", "rejected", "suspended"] as const) {
      expect(canPractise({ role: "doctor", verification })).toBe(false);
    }
    expect(canPractise({ role: "admin", verification: null })).toBe(false);
  });

  it("sends each role to its own screens", () => {
    expect(homePathFor("patient")).toBe("/");
    expect(homePathFor("doctor")).toBe("/appointments");
    expect(homePathFor("admin")).toBe("/admin");
  });

  it("pins the consent text version", () => {
    expect(CONSENT_VERSION).toBe("mvp-2026-12-17");
  });
});
