import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_TTL_MS } from "@/packages/tenancy";
import { isRotationDue, sessionCookieName } from "../auth";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sessionCookieName", () => {
  it("keeps the plain name in development (no HTTPS, so no __Host-)", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(sessionCookieName()).toBe("hf_session");
  });

  it("prefixes __Host- in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(sessionCookieName()).toBe("__Host-hf_session");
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
