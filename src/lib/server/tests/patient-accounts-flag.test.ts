import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

const ROUTES = [
  "bookings",
  "drafts",
  "login",
  "logout",
  "payments",
  "payments/confirm",
  "resend",
  "signup",
  "verify",
];

describe("patient account API while the accounts are switched off", () => {
  it.each(ROUTES)("/api/patient/%s answers 404 and does nothing", async (route) => {
    vi.stubEnv("PATIENT_ACCOUNTS", "");
    const handler = await import(`@/app/api/patient/${route}/route`);
    const response = await handler.POST(
      new Request(`http://localhost/api/patient/${route}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "a@b.test", password: "x" }),
      }),
    );
    expect(response.status).toBe(404);
  });
});
