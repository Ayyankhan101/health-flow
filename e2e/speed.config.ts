/**
 * Screen load times on a slowed network (NFR-01, NFR-15): `npm run build`, then
 * `E2E_DATABASE_URL=… npm run measure:speed`. It reports and does not fail.
 */
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig(base, {
  testMatch: "*.measure.ts",
  timeout: 20 * 60_000,
  reporter: "list",
  // Tracing would add its own work to what is being timed.
  use: { ...base.use, trace: "off" },
});
