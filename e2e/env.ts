/**
 * The settings the server under test and the tests themselves share. The suite
 * empties its database, so it only accepts a local one whose name ends in _e2e.
 */
import { randomBytes } from "node:crypto";

const url = process.env.E2E_DATABASE_URL ?? "";
const database = url ? new URL(url) : null;
if (
  !database ||
  !["postgres:", "postgresql:"].includes(database.protocol) ||
  !["127.0.0.1", "localhost"].includes(database.hostname) ||
  database.searchParams.has("host") ||
  !database.pathname.endsWith("_e2e")
) {
  throw new Error("Set E2E_DATABASE_URL to a local database whose name ends in _e2e.");
}

export const PORT = 3100;
export const ORIGIN = `http://127.0.0.1:${PORT}`;

// Set on process.env so Playwright's workers and the server see the same values.
Object.assign(process.env, {
  DATABASE_URL: url,
  DATABASE_CA_CERT: "",
  DATA_MODE: "",
  APP_ORIGIN: ORIGIN,
  COOKIE_SECURE: "0",
  LLM_PROVIDER: "fake",
  ENGLISH_PROVIDER: "fake",
  SPEECH_PROVIDER: "fake",
  VERIFICATION_DELIVERY: "screen",
  PAYMENT_PROVIDER: "fake",
  // No test asks another company for anything.
  CLOUDFLARE_TURN_KEY_ID: "",
  CLOUDFLARE_TURN_API_TOKEN: "",
  DEMO_CALL_ANYTIME: "",
});
process.env.E2E_SESSION_SECRET ??= randomBytes(48).toString("base64");
process.env.E2E_ENCRYPTION_KEY ??= randomBytes(48).toString("base64");
process.env.SESSION_SECRET = process.env.E2E_SESSION_SECRET;
process.env.PHONE_ENCRYPTION_KEY = process.env.E2E_ENCRYPTION_KEY;
