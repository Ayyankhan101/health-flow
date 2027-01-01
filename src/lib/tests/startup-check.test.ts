import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sessionCookieName, sessionCookieSecure } from "../server/http";
import { assertProductionEnv, productionProblems } from "../startup-check";

const SECRET = "s".repeat(32);
const HOSTED = "postgres://user:hunter2@db.example.supabase.co:5432/postgres";
const GOOD = {
  NODE_ENV: "production",
  DATABASE_URL: HOSTED,
  DATABASE_CA_CERT: "pem",
  SESSION_SECRET: SECRET,
  PHONE_ENCRYPTION_KEY: SECRET,
  APP_ORIGIN: "https://clinic.example",
};
const problems = (changes: Record<string, string | undefined>) =>
  productionProblems({ ...GOOD, ...changes }).join("\n");

describe("what production needs before it starts", () => {
  it("accepts a complete configuration", () => {
    expect(productionProblems(GOOD)).toEqual([]);
  });

  it.each(["DATABASE_URL", "SESSION_SECRET", "PHONE_ENCRYPTION_KEY"])(
    "needs %s",
    (name) => {
      expect(problems({ [name]: undefined })).toContain(name);
      expect(problems({ [name]: "" })).toContain(name);
    },
  );

  it.each(["SESSION_SECRET", "PHONE_ENCRYPTION_KEY"])(
    "needs %s to be at least 32 characters",
    (name) => {
      expect(problems({ [name]: "s".repeat(31) })).toContain(name);
    },
  );

  it.each([
    { LLM_PROVIDER: "groq", SPEECH_PROVIDER: "azure" },
    { LLM_PROVIDER: "groq", SPEECH_PROVIDER: " Groq " },
    { LLM_PROVIDER: "ollama", SPEECH_PROVIDER: "local" },
    { LLM_PROVIDER: "fake", SPEECH_PROVIDER: "" },
  ])("accepts a service the consent text names, or one of its own: %o", (services) => {
    expect(problems(services)).toBe("");
  });

  it("refuses a company the patient was not told about", () => {
    expect(problems({ LLM_PROVIDER: "groq, Anthropic" })).toContain("LLM_PROVIDER");
    expect(problems({ SPEECH_PROVIDER: "elevenlabs" })).toContain("SPEECH_PROVIDER");
  });

  it("refuses a relay for the calls that is only half set up", () => {
    const half = { ...GOOD, CLOUDFLARE_TURN_KEY_ID: "key-1" };
    expect(productionProblems(half)).toEqual(["CLOUDFLARE_TURN_API_TOKEN is not set"]);
    expect(productionProblems({ ...half, CLOUDFLARE_TURN_API_TOKEN: "t" })).toEqual([]);
  });

  it("refuses calls at any time outside the demo", () => {
    expect(problems({ DEMO_CALL_ANYTIME: "1" })).toContain("DEMO_CALL_ANYTIME");
    expect(problems({ DEMO_CALL_ANYTIME: "" })).toBe("");
    const demo = {
      DATA_MODE: "demo",
      DEMO_DATABASE_URL: `${HOSTED}_demo`,
      DEMO_SESSION_SECRET: "d".repeat(32),
      DEMO_PHONE_ENCRYPTION_KEY: "d".repeat(32),
    };
    expect(problems({ ...demo, DEMO_CALL_ANYTIME: "1" })).toBe("");
  });

  it("names every problem at once, and never a value", () => {
    const found = productionProblems({ NODE_ENV: "production", DATABASE_URL: HOSTED });
    expect(found).toHaveLength(4);
    expect(found.join()).not.toContain("hunter2");
  });

  it("needs the database certificate for a hosted database only", () => {
    expect(problems({ DATABASE_CA_CERT: undefined })).toContain("DATABASE_CA_CERT");
    expect(
      problems({
        DATABASE_CA_CERT: undefined,
        DATABASE_URL: "postgres://u:p@localhost:5432/db",
      }),
    ).toBe("");
    expect(
      problems({
        DATABASE_CA_CERT: undefined,
        DATABASE_URL: `${HOSTED}?sslmode=verify-full`,
      }),
    ).toBe("");
  });

  it.each([
    "sslmode=disable",
    "sslmode=no-verify",
    "ssl=0",
    "ssl=false",
    "uselibpqcompat=true&sslmode=require",
    "uselibpqcompat=true&sslmode=prefer",
    "ssl=no-verify",
    "sslmode=",
    "sslmode=verify-full&sslmode=disable",
    "sslmode=verify-full&sslmode=no-verify",
  ])("refuses a hosted database URL with %s", (query) => {
    expect(problems({ DATABASE_URL: `${HOSTED}?${query}` })).toContain("verification");
  });

  it("judges the host that pg connects to, not the one before the question mark", () => {
    for (const url of [
      "postgres://u:p@localhost/d?host=db.example.com",
      "postgres:///d?host=db.example.com",
    ]) {
      expect(problems({ DATABASE_CA_CERT: undefined, DATABASE_URL: url })).not.toBe("");
    }
    expect(
      problems({
        DATABASE_CA_CERT: undefined,
        DATABASE_URL: "postgres:///d?host=/var/run/postgresql",
      }),
    ).toBe("");
  });

  it("checks the real database in demo mode too, since the build migrates it", () => {
    expect(
      problems({
        DATA_MODE: "demo",
        DATABASE_URL: `${HOSTED}?sslmode=no-verify`,
        DEMO_DATABASE_URL: "postgres://u:p@demo.example.com:5432/db",
        DEMO_SESSION_SECRET: "e".repeat(32),
        DEMO_PHONE_ENCRYPTION_KEY: "d".repeat(32),
      }),
    ).toContain("verification");
  });

  it("needs an address that writes are accepted from", () => {
    expect(problems({ APP_ORIGIN: undefined })).toContain("APP_ORIGIN");
    expect(problems({ APP_ORIGIN: "not an address" })).toContain("APP_ORIGIN");
    expect(problems({ APP_ORIGIN: "clinic.example:3055" })).toContain("APP_ORIGIN");
    expect(problems({ APP_ORIGIN: undefined, VERCEL_URL: "app.vercel.app" })).toBe("");
  });

  it("refuses a plain cookie on Vercel, and allows it on a server of one's own", () => {
    expect(problems({ COOKIE_SECURE: "0", VERCEL: "1" })).toContain("COOKIE_SECURE");
    expect(problems({ COOKIE_SECURE: "0" })).toBe("");
  });

  it("checks the demo set in demo mode", () => {
    const demo = {
      DATA_MODE: "demo",
      DEMO_DATABASE_URL: "postgres://u:p@demo.example.com:5432/db",
      DEMO_SESSION_SECRET: "short",
      DEMO_PHONE_ENCRYPTION_KEY: "d".repeat(32),
    };
    expect(problems(demo)).toContain("DEMO_SESSION_SECRET");
    expect(problems({ ...demo, DEMO_SESSION_SECRET: "e".repeat(32) })).toBe("");
    expect(problems({ DATA_MODE: "demo" })).toContain("DEMO_DATABASE_URL");
  });

  it("stops a production start, but not development or a preview", () => {
    const bad = { ...GOOD, SESSION_SECRET: undefined };
    expect(() => assertProductionEnv(bad)).toThrow("SESSION_SECRET");
    expect(() => assertProductionEnv({ ...bad, NODE_ENV: "development" })).not.toThrow();
    expect(() => assertProductionEnv({ ...bad, VERCEL_ENV: "preview" })).not.toThrow();
  });

  it("runs before the production migration, so a bad setting stops the deploy", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(scripts["vercel-build"]).toContain(
      "NODE_ENV=production npm run check:env && NODE_ENV=production npm run db:migrate",
    );
  });
});

describe("the session cookie", () => {
  it("is Secure and __Host- in production unless turned off", () => {
    expect(sessionCookieSecure({ NODE_ENV: "production" })).toBe(true);
    expect(sessionCookieName({ NODE_ENV: "production" })).toBe("__Host-hf_session");
    const plain = { NODE_ENV: "production", COOKIE_SECURE: "0" };
    expect(sessionCookieSecure(plain)).toBe(false);
    expect(sessionCookieName(plain)).toBe("hf_session");
    expect(sessionCookieSecure({ NODE_ENV: "development" })).toBe(false);
  });
});
