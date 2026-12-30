import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { POST } from "@/app/api/auth/[action]/route";
import { registerPatient } from "../accounts";
import { PASSWORD } from "./fixtures";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
  headers: async () => new Headers(),
}));

beforeEach(async () => {
  await resetDatabase();
  vi.unstubAllEnvs();
});

async function signIn(email: string, extra: Record<string, unknown>) {
  const request = new Request("http://app.test/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: email, password: PASSWORD, ...extra }),
  });
  const response = await POST(request, { params: Promise.resolve({ action: "login" }) });
  return (await response.json()) as { home?: string; error?: string };
}

/** A patient who has proved their contact, so that sign-in leads home. */
async function aPatientEmail() {
  const { userId } = await registerPatient({
    fullName: "Test Patient",
    email: "patient@example.test",
    password: PASSWORD,
    locale: "en",
  });
  await db
    .update(userAccount)
    .set({ verifiedAt: new Date() })
    .where(eq(userAccount.id, userId));
  return "patient@example.test";
}

describe("signing in from a page that asked for it", () => {
  it("goes back to that page instead of the home of the role", async () => {
    const email = await aPatientEmail();
    expect((await signIn(email, {})).home).toBe("/");
    expect((await signIn(email, { next: "/records" })).home).toBe("/records");
    expect((await signIn(email, { next: "/doctors/abc?x=1" })).home).toBe(
      "/doctors/abc?x=1",
    );
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "x",
    ["/records"],
  ])("ignores %j and goes home", async (next) => {
    const email = await aPatientEmail();
    expect((await signIn(email, { next })).home).toBe("/");
  });

  it("keeps the page through the code a new patient has to enter", async () => {
    vi.stubEnv("VERIFICATION_DELIVERY", "screen");
    await registerPatient({
      fullName: "New Patient",
      email: "new@example.test",
      password: PASSWORD,
      locale: "en",
    });
    expect((await signIn("new@example.test", { next: "/doctors/abc" })).home).toBe(
      "/verify?next=%2Fdoctors%2Fabc",
    );
    expect((await signIn("new@example.test", {})).home).toBe("/verify");
  });

  it("leaves a doctor or an admin to be turned away by the page itself", async () => {
    // The page checks the role, so a wrong page lands on the home of the role.
    const email = await aPatientEmail();
    expect((await signIn(email, { next: "/admin" })).home).toBe("/admin");
  });
});
