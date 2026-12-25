import { afterEach, describe, expect, it, vi } from "vitest";
import { hashWithSessionSecret } from "../crypto";

afterEach(() => vi.unstubAllEnvs());

describe("hashWithSessionSecret", () => {
  it("refuses to run in production without SESSION_SECRET", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "");
    expect(() => hashWithSessionSecret("203.0.113.9")).toThrow("SESSION_SECRET");
  });

  it("hashes with the configured secret in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "a".repeat(32));
    const hash = hashWithSessionSecret("203.0.113.9");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashWithSessionSecret("203.0.113.9")).toBe(hash);
    vi.stubEnv("SESSION_SECRET", "b".repeat(32));
    expect(hashWithSessionSecret("203.0.113.9")).not.toBe(hash);
  });

  it("still works without a secret outside production", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SESSION_SECRET", "");
    expect(hashWithSessionSecret("203.0.113.9")).toMatch(/^[0-9a-f]{64}$/);
  });
});
