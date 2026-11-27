import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  // Turn-advance assertions must tolerate a local CPU LLM: qwen2.5:3b on
  // the server takes ~10 s per extraction with the full slot list in the
  // prompt, and ~30 s when Ollama has just reloaded the weights after the
  // keep_alive window expired. 30 s covers a warm turn with headroom.
  expect: { timeout: 30_000 },
  // E2E_BASE_URL points the suite at a deployed instance (e.g. the Arch
  // server over Tailscale); without it the suite runs against local dev.
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3055",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
  ],
  // Against a deployed URL there is no local server to start or reuse.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        // The account specs need the path that is off by default (ADR-0009).
        env: { PATIENT_ACCOUNTS: "on" },
        url: "http://127.0.0.1:3055",
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
