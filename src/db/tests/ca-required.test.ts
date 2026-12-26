import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { connectionOptions } from "../config";

const HOSTED = "postgres://user:pw@db.example.supabase.co:5432/postgres";
const LOCAL = "postgres://user:pw@localhost:5432/postgres";

describe("connectionOptions in production", () => {
  it("refuses a hosted database without DATABASE_CA_CERT", () => {
    expect(() => connectionOptions(HOSTED, { NODE_ENV: "production" })).toThrow(
      "DATABASE_CA_CERT",
    );
  });

  it("verifies the certificate when the CA is set", () => {
    expect(
      connectionOptions(HOSTED, { NODE_ENV: "production", DATABASE_CA_CERT: "a\\nb" }).ssl,
    ).toEqual({ ca: "a\nb", rejectUnauthorized: true });
  });

  it("does not ask for a certificate on a local database", () => {
    expect(connectionOptions(LOCAL, { NODE_ENV: "production" })).toEqual({
      connectionString: LOCAL,
    });
  });

  it("keeps the old behaviour outside production", () => {
    expect(connectionOptions(HOSTED, {}).ssl).toEqual({ rejectUnauthorized: false });
  });
});

describe("the production build", () => {
  it("runs the migration as production, so a missing CA stops the deploy", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(scripts["vercel-build"]).toContain("NODE_ENV=production npm run db:migrate");
  });
});
