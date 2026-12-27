/**
 * Browser tests against the production build: run `npm run build` first, then
 * `E2E_DATABASE_URL=postgresql://…/healthflow_e2e npm run test:e2e`.
 * PLAYWRIGHT_CHROMIUM_PATH uses an installed Chromium instead of Playwright's.
 */
import { defineConfig } from "@playwright/test";
import { ORIGIN, PORT } from "./env";

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  globalSetup: "./reset.ts",
  outputDir: "../test-results",
  // One database and one server: tests take turns.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  // The full journey is long, and CI runners are slower than a laptop.
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: ORIGIN,
    trace: "retain-on-failure",
    permissions: ["camera", "microphone"],
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        // Both ends of a call are on this machine, whatever its network allows.
        "--allow-loopback-in-peer-connection",
      ],
    },
  },
  webServer: {
    command: `node_modules/.bin/next start -p ${PORT} -H 127.0.0.1`,
    cwd: "..",
    url: `${ORIGIN}/api/health`,
    reuseExistingServer: false,
    // As deployed, whatever the shell that started the tests has set.
    env: { NODE_ENV: "production" },
  },
});
