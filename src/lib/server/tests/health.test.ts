import { afterEach, describe, expect, it, vi } from "vitest";

const NAMES = [
  "DATA_MODE",
  "DEMO_DATABASE_URL",
  "DEMO_PHONE_ENCRYPTION_KEY",
  "DEMO_SESSION_SECRET",
] as const;
const saved = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]));

afterEach(async () => {
  for (const name of NAMES) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
  const holder = globalThis as { healthflowPool?: { end(): Promise<void> } };
  await holder.healthflowPool?.end();
  holder.healthflowPool = undefined;
  vi.resetModules();
});

async function health() {
  vi.resetModules();
  (globalThis as { healthflowPool?: unknown }).healthflowPool = undefined;
  const { GET } = await import("@/app/api/health/route");
  const response = await GET();
  return { status: response.status, body: await response.json() };
}

describe("GET /api/health", () => {
  it("reports the real data by default", async () => {
    delete process.env.DATA_MODE;
    expect(await health()).toEqual({
      status: 200,
      body: { ok: true, database: "up", mode: "real" },
    });
  });

  it("reports demo mode, so the switch script can confirm a redeploy took effect", async () => {
    process.env.DATA_MODE = "demo";
    // The same test database, spelled differently: demo mode refuses a URL equal to the real one.
    const url = process.env.DATABASE_URL ?? "";
    process.env.DEMO_DATABASE_URL = `${url}${url.includes("?") ? "&" : "?"}application_name=hf-demo-test`;
    process.env.DEMO_PHONE_ENCRYPTION_KEY = "demo-key-0123456789-abcdefghijklmnopqrstuv";
    process.env.DEMO_SESSION_SECRET = "demo-session-secret";

    expect(await health()).toEqual({
      status: 200,
      body: { ok: true, database: "up", mode: "demo" },
    });
  });

  it("is down and says so when the mode is misconfigured, without naming any value", async () => {
    process.env.DATA_MODE = "typo";

    const { status, body } = await health();

    expect(status).toBe(503);
    expect(body).toEqual({ ok: false, database: "down", mode: "invalid" });
  });
});
