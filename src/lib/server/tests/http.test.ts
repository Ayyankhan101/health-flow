import { afterEach, describe, expect, it, vi } from "vitest";
import { isSameOrigin, sessionCookieName } from "../http";

afterEach(() => {
  vi.unstubAllEnvs();
});

function postWithOrigin(origin: string): Request {
  return new Request("http://localhost:3000/api/test", {
    method: "POST",
    headers: { origin },
  });
}

describe("isSameOrigin", () => {
  it("checks the origin against APP_ORIGIN when it is set", () => {
    vi.stubEnv("APP_ORIGIN", "https://clinic.example");
    expect(isSameOrigin(postWithOrigin("https://clinic.example"))).toBe(true);
    expect(isSameOrigin(postWithOrigin("https://evil.example"))).toBe(false);
  });

  it("fails closed without APP_ORIGIN in production", () => {
    vi.stubEnv("APP_ORIGIN", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(isSameOrigin(postWithOrigin("https://evil.example"))).toBe(false);
  });

  it("still allows local development when APP_ORIGIN is unset", () => {
    vi.stubEnv("APP_ORIGIN", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(isSameOrigin(postWithOrigin("http://127.0.0.1:3055"))).toBe(true);
  });

  it("treats a missing Origin header as same-origin (cookie keeps it SameSite=Lax)", () => {
    vi.stubEnv("APP_ORIGIN", "https://clinic.example");
    expect(
      isSameOrigin(new Request("https://clinic.example/api/test", { method: "POST" })),
    ).toBe(true);
  });
});

describe("sessionCookieName", () => {
  it("uses the __Host- prefix whenever the cookie is Secure", () => {
    expect(sessionCookieName({ NODE_ENV: "production" })).toBe("__Host-hf_session");
    expect(sessionCookieName({ NODE_ENV: "production", COOKIE_SECURE: "0" })).toBe(
      "hf_session",
    );
    expect(sessionCookieName({ NODE_ENV: "development" })).toBe("hf_session");
  });
});
