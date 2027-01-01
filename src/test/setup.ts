import { config } from "dotenv";

config();

// Unit tests must never touch the development database.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

// Tests reset their database between runs, so they must never follow DATA_MODE=demo
// to the hosted demo database. A test that needs demo mode sets it itself.
delete process.env.DATA_MODE;
delete process.env.DEMO_CALL_ANYTIME;
// Joining a call would ask Cloudflare for a login.
delete process.env.CLOUDFLARE_TURN_KEY_ID;
delete process.env.CLOUDFLARE_TURN_API_TOKEN;

// Both optional steps are off unless a test turns one on with vi.stubEnv.
delete process.env.VERIFICATION_DELIVERY;
delete process.env.PAYMENT_PROVIDER;

process.env.LLM_PROVIDER = "fake";
process.env.SPEECH_PROVIDER = "fake";
