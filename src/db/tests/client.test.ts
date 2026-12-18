import { afterEach, describe, expect, it, vi } from "vitest";

const saved = process.env.DATABASE_URL;

afterEach(() => {
  if (saved === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = saved;
  vi.resetModules();
});

describe("database client", () => {
  it("can be imported without DATABASE_URL, so builds and previews need no database", async () => {
    delete process.env.DATABASE_URL;
    vi.resetModules();

    const mod = await import("../client");

    expect(typeof mod.getPool).toBe("function");
  });

  it("fails on first use and names the missing variable", async () => {
    delete process.env.DATABASE_URL;
    vi.resetModules();

    const { db } = await import("../client");

    expect(() => db.select()).toThrow("DATABASE_URL is not set");
  });
});
