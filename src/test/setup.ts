import { config } from "dotenv";

config();

// Unit tests must never touch the development database.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

process.env.LLM_PROVIDER = "fake";
process.env.SPEECH_PROVIDER = "fake";
