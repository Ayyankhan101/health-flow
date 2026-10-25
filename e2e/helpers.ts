import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Credentials produced by `npm run db:seed`. */
export const SEED_EMAIL = process.env.SEED_EMAIL ?? "admin@bashir.clinic";
export const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";

export const COMPLETED_TITLE = "Thank you — your report is ready";
export const STATUS_TITLE = "Your interview is finished";
export const STOPPED_TITLE = "This interview is already finished";

/** Signs the seeded clinic admin in; cookies land in the caller's context. */
export async function signInViaApi(request: APIRequestContext): Promise<void> {
  const response = await request.post("/api/auth/login", {
    data: { email: SEED_EMAIL, password: SEED_PASSWORD },
  });
  if (!response.ok()) {
    throw new Error(`login failed: ${response.status()} ${await response.text()}`);
  }
}

/** Creates an appointment and returns its interview path, e.g. `/i/<token>`. */
export async function createInvite(
  request: APIRequestContext,
  patientName: string,
): Promise<string> {
  const scheduledFor = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const response = await request.post("/api/clinic/appointments", {
    data: { patientName, scheduledFor, templateId: "general", locale: "en" },
  });
  const body = (await response.json()) as { inviteUrl?: string; error?: string };
  if (!response.ok() || !body.inviteUrl) {
    throw new Error(`appointment failed: ${JSON.stringify(body)}`);
  }
  return new URL(body.inviteUrl).pathname;
}

/** Opens an invitation and gets through the consent gate to question one. */
export async function startInterview(page: Page, invitePath: string): Promise<void> {
  await page.goto(invitePath);
  await expect(
    page.getByRole("heading", { name: "Before we start" }),
  ).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Start the interview" }).click();
  await expect(page.getByText(/^Question 1 of \d+$/)).toBeVisible();
}

/** The "Question N of M" counter in the interview header. */
export function questionCounter(page: Page) {
  return page.locator("p").filter({ hasText: /^Question \d+ of \d+$/ });
}
