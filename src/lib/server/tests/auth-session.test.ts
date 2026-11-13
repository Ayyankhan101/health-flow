import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_TTL_MS } from "@/packages/tenancy";
import { isRotationDue, sessionCookieName, sessionCookieSecure } from "../auth";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sessionCookieName", () => {
  it("keeps the plain name in development (no HTTPS, so no __Host-)", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COOKIE_SECURE", "");
    expect(sessionCookieName()).toBe("hf_session");
  });

  it("prefixes __Host- in production over HTTPS (the default)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "1");
    expect(sessionCookieName()).toBe("__Host-hf_session");
  });

  it("prefixes __Host- in production when COOKIE_SECURE is unset (defaults to Secure)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "");
    expect(sessionCookieName()).toBe("__Host-hf_session");
  });

  // Production over plain HTTP (COOKIE_SECURE=0): browsers refuse a __Host-
  // cookie that is not Secure, so the name must fall back to the plain one —
  // exactly matching what cookieOptions() sends for `secure`.
  it("keeps the plain name in production over HTTP (COOKIE_SECURE=0)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "0");
    expect(sessionCookieName()).toBe("hf_session");
  });

  it("never uses the __Host- prefix unless the cookie is also Secure", () => {
    for (const [nodeEnv, cookieSecure] of [
      ["development", "1"],
      ["development", "0"],
      ["development", ""],
      ["production", "1"],
      ["production", "0"],
      ["production", ""],
      ["test", ""],
    ] as const) {
      vi.stubEnv("NODE_ENV", nodeEnv);
      vi.stubEnv("COOKIE_SECURE", cookieSecure);
      const name = sessionCookieName();
      expect(name.startsWith("__Host-")).toBe(sessionCookieSecure());
    }
  });
});

describe("isRotationDue", () => {
  const now = new Date(0);

  it("is not due for a fresh session", () => {
    expect(isRotationDue(new Date(now.getTime() + SESSION_TTL_MS), now)).toBe(false);
  });

  it("is due once half the session lifetime has passed", () => {
    expect(
      isRotationDue(new Date(now.getTime() + SESSION_TTL_MS / 2 - 1), now),
    ).toBe(true);
    expect(
      isRotationDue(new Date(now.getTime() + SESSION_TTL_MS / 2), now),
    ).toBe(true);
  });

  it("is due for an already expired session (the guard above decides)", () => {
    expect(isRotationDue(new Date(now.getTime() - 1), now)).toBe(true);
  });
});
