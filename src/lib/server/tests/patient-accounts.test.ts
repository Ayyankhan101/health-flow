import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { auditEvent, patientAccount, patientSession, verificationCode } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { hashToken } from "@/packages/tenancy";
import { sessionCookieName } from "../auth";
import {
  MAX_VERIFICATION_ATTEMPTS,
  PATIENT_SESSION_COOKIE,
  VERIFICATION_TTL_MS,
  authenticatePatient,
  createPatientAccount,
  createPatientSession,
  issueVerificationCode,
  loadPatientSession,
  patientSessionCookieName,
  revokePatientSession,
  signUpPatient,
  verifyPatientCode,
} from "../patient-auth";
import {
  LOGIN_IP_LIMIT,
  PATIENT_LOGIN_EMAIL_LIMIT,
  PATIENT_LOGIN_IP_LIMIT,
  PATIENT_OTP_EMAIL_LIMIT,
  PATIENT_OTP_IP_LIMIT,
  consumeLoginRateLimits,
  consumePatientLoginRateLimits,
  consumePatientOtpRateLimits,
} from "../rate-limit";

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function signUp(email = "sara@example.test"): Promise<string> {
  const result = await createPatientAccount({
    email,
    password: "correct-horse-battery",
    displayName: "Sara Khan",
  });
  if (!result.ok) throw new Error(`signup failed: ${result.error}`);
  return result.accountId;
}

describe("createPatientAccount", () => {
  it("creates an unverified account with a normalised e-mail and a hashed password", async () => {
    const result = await createPatientAccount({
      email: "  Sara@Example.Test ",
      password: "correct-horse-battery",
      displayName: "Sara Khan",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [row] = await db.select().from(patientAccount).where(eq(patientAccount.id, result.accountId));
    expect(row.email).toBe("sara@example.test");
    expect(row.displayName).toBe("Sara Khan");
    expect(row.emailVerifiedAt).toBeNull();
    expect(row.passwordHash).not.toBe("correct-horse-battery");
    expect(row.passwordHash.startsWith("scrypt$")).toBe(true);
  });

  it("refuses a duplicate e-mail regardless of case or padding", async () => {
    await signUp("sara@example.test");
    const duplicate = await createPatientAccount({
      email: "  SARA@example.test ",
      password: "another-strong-pass",
      displayName: "Sara K",
    });
    expect(duplicate.ok).toBe(false);
  });

  it("refuses a weak password", async () => {
    const weak = await createPatientAccount({
      email: "weak@example.test",
      password: "short123",
      displayName: "Weak",
    });
    expect(weak.ok).toBe(false);
  });

  it("audits the sign-up against no clinic", async () => {
    await signUp();
    const [event] = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "patient.signed_up"));
    expect(event).toBeTruthy();
    expect(event.clinicId).toBeNull();
    expect(event.actorType).toBe("patient");
  });
});

describe("verification codes", () => {
  it("returns a six-digit code and stores only its hash", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);

    expect(code).toMatch(/^\d{6}$/);

    const [row] = await db.select().from(verificationCode);
    expect(row.accountId).toBe(accountId);
    expect(row.codeHash).toBe(hashToken(code));
    expect(row.codeHash).not.toBe(code);
    expect(row.consumedAt).toBeNull();
  });

  it("expires ten minutes after issue", async () => {
    const accountId = await signUp();
    const before = Date.now();
    await issueVerificationCode(accountId);
    const [row] = await db.select().from(verificationCode);

    const ttl = row.expiresAt.getTime() - before;
    expect(ttl).toBeGreaterThanOrEqual(VERIFICATION_TTL_MS - 5_000);
    expect(ttl).toBeLessThanOrEqual(VERIFICATION_TTL_MS + 5_000);
  });

  it("keeps only one live code: reissuing consumes the previous", async () => {
    const accountId = await signUp();
    await issueVerificationCode(accountId);
    await issueVerificationCode(accountId);

    const rows = await db.select().from(verificationCode);
    expect(rows).toHaveLength(2);
    expect(rows.filter((row) => row.consumedAt === null)).toHaveLength(1);
  });

  it("verifies with the correct code, once only", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);

    const first = await verifyPatientCode("sara@example.test", code);
    expect(first).toEqual({ ok: true, accountId });

    const [account] = await db.select().from(patientAccount).where(eq(patientAccount.id, accountId));
    expect(account.emailVerifiedAt).not.toBeNull();

    const reused = await verifyPatientCode("sara@example.test", code);
    expect(reused.ok).toBe(false);
  });

  it("locks the code after the wrong code is tried too many times", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    const wrongCode = code === "000000" ? "111111" : "000000";

    for (let attempt = 0; attempt < MAX_VERIFICATION_ATTEMPTS; attempt += 1) {
      const wrong = await verifyPatientCode("sara@example.test", wrongCode);
      expect(wrong.ok).toBe(false);
    }

    const afterCap = await verifyPatientCode("sara@example.test", code);
    expect(afterCap.ok).toBe(false);

    const [account] = await db.select().from(patientAccount).where(eq(patientAccount.id, accountId));
    expect(account.emailVerifiedAt).toBeNull();
  });

  it("rejects an expired code", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    await db
      .update(verificationCode)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verificationCode.accountId, accountId));

    const expired = await verifyPatientCode("sara@example.test", code);
    expect(expired.ok).toBe(false);
  });

  it("rejects a code for an e-mail that has no account", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);

    const unknown = await verifyPatientCode("nobody@example.test", code);
    expect(unknown.ok).toBe(false);
  });
});

describe("authenticatePatient", () => {
  it("signs in a verified account with the right password", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    await verifyPatientCode("sara@example.test", code);

    const result = await authenticatePatient("sara@example.test", "correct-horse-battery");
    expect(result).toEqual({ ok: true, accountId });
  });

  it("refuses an account whose e-mail is not verified", async () => {
    await signUp();
    const result = await authenticatePatient("sara@example.test", "correct-horse-battery");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/verif/i);
  });

  it("refuses a wrong password", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    await verifyPatientCode("sara@example.test", code);

    const result = await authenticatePatient("sara@example.test", "not-the-password");
    expect(result.ok).toBe(false);
  });

  it("gives the same error for an unknown e-mail and a wrong password", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    await verifyPatientCode("sara@example.test", code);

    const wrongPassword = await authenticatePatient("sara@example.test", "not-the-password");
    const unknownEmail = await authenticatePatient("ghost@example.test", "not-the-password");
    expect(wrongPassword.ok).toBe(false);
    expect(unknownEmail.ok).toBe(false);
    if (!wrongPassword.ok && !unknownEmail.ok) {
      expect(wrongPassword.error).toBe(unknownEmail.error);
    }
  });

  it("audits a failed sign-in", async () => {
    const accountId = await signUp();
    const code = await issueVerificationCode(accountId);
    await verifyPatientCode("sara@example.test", code);
    await authenticatePatient("sara@example.test", "not-the-password");

    const [event] = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "patient.auth_failed"));
    expect(event).toBeTruthy();
    expect(event.actorType).toBe("patient");
    expect(event.clinicId).toBeNull();
  });
});

describe("patient sessions", () => {
  it("returns a token and stores only its hash", async () => {
    const accountId = await signUp();
    const session = await createPatientSession(accountId);

    expect(session.token.length).toBeGreaterThan(20);
    const [row] = await db.select().from(patientSession);
    expect(row.accountId).toBe(accountId);
    expect(row.tokenHash).toBe(hashToken(session.token));
    expect(row.tokenHash).not.toBe(session.token);
    expect(row.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("resolves a live token to the account", async () => {
    const accountId = await signUp();
    const { token } = await createPatientSession(accountId);

    const patient = await loadPatientSession(token);
    expect(patient).toEqual({
      id: accountId,
      email: "sara@example.test",
      displayName: "Sara Khan",
    });
  });

  it("returns null for an expired session", async () => {
    const accountId = await signUp();
    const { token } = await createPatientSession(accountId);
    await db
      .update(patientSession)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(patientSession.accountId, accountId));

    expect(await loadPatientSession(token)).toBeNull();
  });

  it("returns null after the session is revoked", async () => {
    const accountId = await signUp();
    const { token } = await createPatientSession(accountId);
    await revokePatientSession(token);

    expect(await loadPatientSession(token)).toBeNull();
    const [row] = await db.select().from(patientSession).where(eq(patientSession.accountId, accountId));
    expect(row.revokedAt).not.toBeNull();
  });

  it("uses a cookie name distinct from the doctor session", () => {
    expect(PATIENT_SESSION_COOKIE).not.toBe("hf_session");
    expect(PATIENT_SESSION_COOKIE).toBe("hf_patient_session");
  });

  it("only prefixes __Host- when the cookie is also Secure", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COOKIE_SECURE", "");
    expect(patientSessionCookieName()).toBe("hf_patient_session");

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "1");
    expect(patientSessionCookieName()).toBe("__Host-hf_patient_session");

    vi.stubEnv("COOKIE_SECURE", "0");
    expect(patientSessionCookieName()).toBe("hf_patient_session");
    expect(patientSessionCookieName().startsWith("__Host-")).toBe(false);
    expect(sessionCookieName()).not.toBe(patientSessionCookieName());
  });
});

describe("patient rate limits", () => {
  it("caps the configured patient limits", () => {
    expect(PATIENT_LOGIN_IP_LIMIT).toBe(10);
    expect(PATIENT_LOGIN_EMAIL_LIMIT).toBe(20);
    expect(PATIENT_OTP_IP_LIMIT).toBeGreaterThan(0);
    expect(PATIENT_OTP_EMAIL_LIMIT).toBeGreaterThan(0);
  });

  it("does not share counters with the doctor login limits", async () => {
    for (let i = 0; i < LOGIN_IP_LIMIT; i += 1) {
      await consumeLoginRateLimits("shared-ip", "sara@example.test");
    }
    const doctorBlocked = await consumeLoginRateLimits("shared-ip", "sara@example.test");
    expect(doctorBlocked.allowed).toBe(false);

    const patientAllowed = await consumePatientLoginRateLimits("shared-ip", "sara@example.test");
    expect(patientAllowed.allowed).toBe(true);
  });

  it("does not consume the doctor counters either", async () => {
    for (let i = 0; i < PATIENT_LOGIN_IP_LIMIT; i += 1) {
      await consumePatientLoginRateLimits("shared-ip", "sara@example.test");
    }
    const patientBlocked = await consumePatientLoginRateLimits("shared-ip", "sara@example.test");
    expect(patientBlocked.allowed).toBe(false);

    const doctorAllowed = await consumeLoginRateLimits("shared-ip", "sara@example.test");
    expect(doctorAllowed.allowed).toBe(true);
  });

  it("keeps OTP attempts in their own bucket", async () => {
    for (let i = 0; i < PATIENT_OTP_EMAIL_LIMIT; i += 1) {
      await consumePatientOtpRateLimits("otp-ip", "sara@example.test");
    }
    const otpBlocked = await consumePatientOtpRateLimits("otp-ip", "sara@example.test");
    expect(otpBlocked.allowed).toBe(false);

    const loginAllowed = await consumePatientLoginRateLimits("otp-ip", "sara@example.test");
    expect(loginAllowed.allowed).toBe(true);
  });
});

describe("resetDatabase", () => {
  it("truncates the patient account tables (they must be in every truncate list)", async () => {
    const accountId = await signUp();
    await createPatientSession(accountId);
    await issueVerificationCode(accountId);

    expect((await db.select().from(patientAccount)).length).toBe(1);

    await resetDatabase();

    expect(await db.select().from(patientAccount)).toHaveLength(0);
    expect(await db.select().from(patientSession)).toHaveLength(0);
    expect(await db.select().from(verificationCode)).toHaveLength(0);
  });
});

describe("signUpPatient and the demo verification switch", () => {
  const input = {
    email: "demo@example.test",
    password: "correct-horse-battery",
    displayName: "Demo Patient",
  };

  it("by default issues a code and leaves the account unverified", async () => {
    const result = await signUpPatient(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.verified).toBe(false);

    const [row] = await db.select().from(patientAccount).where(eq(patientAccount.id, result.accountId));
    expect(row.emailVerifiedAt).toBeNull();
    const codes = await db.select().from(verificationCode).where(eq(verificationCode.accountId, result.accountId));
    expect(codes).toHaveLength(1);
  });

  it("with PATIENT_EMAIL_VERIFICATION=off verifies at once, sends no code, and allows sign-in", async () => {
    vi.stubEnv("PATIENT_EMAIL_VERIFICATION", "off");
    const result = await signUpPatient(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.verified).toBe(true);

    const [row] = await db.select().from(patientAccount).where(eq(patientAccount.id, result.accountId));
    expect(row.emailVerifiedAt).not.toBeNull();
    const codes = await db.select().from(verificationCode).where(eq(verificationCode.accountId, result.accountId));
    expect(codes).toHaveLength(0);

    const signedIn = await authenticatePatient(input.email, input.password);
    expect(signedIn.ok).toBe(true);
  });

  it("records in the audit log that verification was skipped", async () => {
    vi.stubEnv("PATIENT_EMAIL_VERIFICATION", "off");
    const result = await signUpPatient(input);
    if (!result.ok) throw new Error("signup failed");
    const events = await db.select().from(auditEvent).where(eq(auditEvent.subjectId, result.accountId));
    expect(events.map((event) => event.action)).toContain("patient.email_verification_skipped");
  });

  it("treats any value other than exactly 'off' as required", async () => {
    vi.stubEnv("PATIENT_EMAIL_VERIFICATION", "false");
    const result = await signUpPatient(input);
    if (!result.ok) throw new Error("signup failed");
    expect(result.verified).toBe(false);
  });
});
