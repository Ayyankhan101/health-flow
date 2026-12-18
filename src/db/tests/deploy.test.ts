import { afterAll, describe, expect, test } from "vitest";
import { trustedOrigins } from "../../lib/origin";
import { getPool } from "../client";
import { connectionOptions, isLocalDatabase, poolSize, seedPassword } from "../config";
import { closeDatabase, ensureMigrated } from "../testing";

afterAll(closeDatabase);

const HOSTED = "postgresql://postgres.ref:pw@aws-0-x.pooler.supabase.com:6543/postgres";
const LOCAL = "postgresql://postgres:postgres@127.0.0.1:5433/healthflow_mvp";

test("every public table has row level security on", async () => {
  // Supabase publishes the public schema over its Data API. Row level security
  // with no policies shuts that door; the app connects as the table owner, which
  // is not subject to it.
  await ensureMigrated();
  const { rows } = await getPool().query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  `);
  expect(rows).toEqual([]);
});

describe("database connection", () => {
  test("local databases are recognised", () => {
    expect(isLocalDatabase(LOCAL)).toBe(true);
    expect(isLocalDatabase("postgresql://localhost:5433/healthflow_mvp")).toBe(true);
    expect(isLocalDatabase(HOSTED)).toBe(false);
  });

  test("a hosted database is reached over TLS, verified when a CA is given", () => {
    expect(connectionOptions(LOCAL, {})).toEqual({ connectionString: LOCAL });
    expect(connectionOptions(HOSTED, {}).ssl).toEqual({ rejectUnauthorized: false });
    expect(connectionOptions(HOSTED, { DATABASE_CA_CERT: "a\\nb" }).ssl).toEqual({
      ca: "a\nb",
      rejectUnauthorized: true,
    });
  });

  test("an explicit sslmode in the URL is left alone", () => {
    const url = `${HOSTED}?sslmode=disable`;
    expect(connectionOptions(url, {})).toEqual({ connectionString: url });
  });

  test("serverless instances keep a small pool", () => {
    expect(poolSize({})).toBe(10);
    expect(poolSize({ VERCEL: "1" })).toBe(3);
    expect(poolSize({ VERCEL: "1", DATABASE_POOL_MAX: "7" })).toBe(7);
  });
});

describe("demo seed password", () => {
  test("the committed password is only used on a local database", () => {
    expect(seedPassword(LOCAL, {}, "committed-password")).toBe("committed-password");
    expect(() => seedPassword(HOSTED, {}, "committed-password")).toThrow(/SEED_PASSWORD/);
    expect(
      seedPassword(HOSTED, { SEED_PASSWORD: "chosen-for-hosted" }, "committed-password"),
    ).toBe("chosen-for-hosted");
  });
});

test("Vercel's own addresses count as this app", () => {
  expect(
    trustedOrigins({
      APP_ORIGIN: "https://clinic.example",
      VERCEL_URL: "app-abc123.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "app.vercel.app",
    }),
  ).toBe("https://clinic.example,https://app.vercel.app,https://app-abc123.vercel.app");
  expect(trustedOrigins({})).toBe("");
});
