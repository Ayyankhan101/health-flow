import { afterEach, describe, expect, it, vi } from "vitest";

const saved = process.env.DATABASE_URL;

const DEMO_NAMES = [
  "DATA_MODE",
  "DEMO_DATABASE_URL",
  "DEMO_PHONE_ENCRYPTION_KEY",
  "DEMO_SESSION_SECRET",
] as const;
const savedDemo = Object.fromEntries(DEMO_NAMES.map((name) => [name, process.env[name]]));

afterEach(() => {
  if (saved === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = saved;
  for (const name of DEMO_NAMES) {
    if (savedDemo[name] === undefined) delete process.env[name];
    else process.env[name] = savedDemo[name];
  }
  (globalThis as { healthflowPool?: unknown }).healthflowPool = undefined;
  vi.resetModules();
});

describe("database client", () => {
  it("can be imported without DATABASE_URL, so builds and previews need no database", async () => {
    delete process.env.DATABASE_URL;
    vi.resetModules();

    const mod = await import("../client");

    expect(typeof mod.getPool).toBe("function");
  });

  it("connects to the demo database in demo mode, even when a real URL is set", async () => {
    process.env.DATABASE_URL = "postgresql://real-host/postgres";
    process.env.DATA_MODE = "demo";
    process.env.DEMO_DATABASE_URL = "postgresql://demo-host/postgres";
    process.env.DEMO_PHONE_ENCRYPTION_KEY = "demo-key-0123456789-abcdefghijklmnopqrstuv";
    process.env.DEMO_SESSION_SECRET = "demo-session-secret";
    vi.resetModules();
    (globalThis as { healthflowPool?: unknown }).healthflowPool = undefined;

    const { getPool } = await import("../client");
    const pool = getPool();

    expect((pool.options as { connectionString?: string }).connectionString).toBe(
      "postgresql://demo-host/postgres",
    );
    await pool.end();
    (globalThis as { healthflowPool?: unknown }).healthflowPool = undefined;
  });

  it("does not fall back to the real database when demo mode lacks its URL", async () => {
    process.env.DATABASE_URL = "postgresql://real-host/postgres";
    process.env.DATA_MODE = "demo";
    delete process.env.DEMO_DATABASE_URL;
    vi.resetModules();
    (globalThis as { healthflowPool?: unknown }).healthflowPool = undefined;

    const { db } = await import("../client");

    expect(() => db.select()).toThrow("DEMO_DATABASE_URL");
  });

  it("fails on first use and names the missing variable", async () => {
    delete process.env.DATABASE_URL;
    vi.resetModules();

    const { db } = await import("../client");

    expect(() => db.select()).toThrow("DATABASE_URL is not set");
  });
});
