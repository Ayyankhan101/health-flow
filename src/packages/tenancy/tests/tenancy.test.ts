import { describe, expect, it } from "vitest";
import {
  CONSENT_VERSION,
  INVITATION_TTL_MS,
  SESSION_TTL_MS,
  assertClinicAccess,
  canAccessClinic,
  canManageClinic,
  createToken,
  hashPassword,
  hashToken,
  invitationExpiry,
  isExpired,
  isStrongEnoughPassword,
  normalizeEmail,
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

  it("expires sessions in 12 hours and invitations in 72", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(sessionExpiry(now).getTime() - now.getTime()).toBe(SESSION_TTL_MS);
    expect(invitationExpiry(now).getTime() - now.getTime()).toBe(INVITATION_TTL_MS);
    expect(isExpired(new Date("2025-12-31T23:59:59.000Z"), now)).toBe(true);
    expect(isExpired(new Date("2026-01-01T00:00:01.000Z"), now)).toBe(false);
  });

  it("normalises e-mail addresses for lookup", () => {
    expect(normalizeEmail("  Doctor@Clinic.PK ")).toBe("doctor@clinic.pk");
  });
});

describe("access control", () => {
  const doctor = { id: "d1", clinicId: "c1", role: "doctor" as const };

  it("allows only the owning clinic", () => {
    expect(canAccessClinic(doctor, "c1")).toBe(true);
    expect(canAccessClinic(doctor, "c2")).toBe(false);
    expect(() => assertClinicAccess(doctor, { clinicId: "c2" })).toThrow(/denied/i);
  });

  it("reserves clinic management for admins", () => {
    expect(canManageClinic(doctor)).toBe(false);
    expect(canManageClinic({ ...doctor, role: "admin" })).toBe(true);
  });

  it("pins the consent text version", () => {
    expect(CONSENT_VERSION).toBe("pilot-2026-10-23");
  });
});
