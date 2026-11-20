import "dotenv/config";
import { Client } from "pg";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Credentials produced by `npm run db:seed`. */
export const SEED_EMAIL = process.env.SEED_EMAIL ?? "admin@bashir.clinic";
export const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "Healthflow-Pilot-2026";
/** The seeded, already-verified patient account (sign-in e2e skips the OTP). */
export const SEED_PATIENT_EMAIL = "patient@bashir.clinic";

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

/** Signs the seeded (already verified) patient in; cookies land in the context. */
export async function signInPatientViaApi(request: APIRequestContext): Promise<void> {
  const response = await request.post("/api/patient/login", {
    data: { email: SEED_PATIENT_EMAIL, password: SEED_PASSWORD },
  });
  if (!response.ok()) {
    throw new Error(`patient login failed: ${response.status()} ${await response.text()}`);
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

/**
 * Clears the first-run state that lives outside the app's own storage, so a
 * suite is repeatable on a database that survives between runs.
 */
export async function resetDoctorTour(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set for e2e");

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query("update doctor set tour_completed_at = null where email = $1", [
      SEED_EMAIL,
    ]);
  } finally {
    await client.end();
  }
}

/**
 * Empties the fixed-window counters. Patient OTP windows last ten minutes, so
 * without this a handful of back-to-back runs would eventually trip the limit
 * from previous runs' attempts rather than the current one's.
 */
export async function clearRateLimits(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set for e2e");

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query("truncate rate_limit restart identity");
  } finally {
    await client.end();
  }
}

/** Closes the first-visit patient intro if this browser has not seen it. */
async function dismissPatientIntro(page: Page): Promise<void> {
  const skip = page.getByRole("button", { name: "Skip" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/**
 * Closes the first-run dashboard tour when this database has not seen it.
 * `tourOpen` starts open from the SSR'd flag, but DoctorTour returns null
 * until a client effect measures the DOM to place its card, so there is no
 * dialog in the server HTML to inspect. Give it a beat to mount, then close
 * it if it did; when the flag is already set nothing ever appears.
 *
 * Every clinic test that does more than look needs this: the tour's veil
 * covers the whole viewport, so it swallows clicks on the page behind it.
 */
export async function dismissDoctorTour(page: Page): Promise<void> {
  const tour = page.getByRole("dialog");
  const appeared = await tour
    .waitFor({ state: "visible", timeout: 3_000 })
    .then(() => true)
    .catch(() => false);

  if (appeared) {
    await tour.getByRole("button", { name: "Skip tour" }).click();
  }
  await expect(tour).toBeHidden();
}

/** Opens an invitation and gets through the consent gate to question one. */
export async function startInterview(page: Page, invitePath: string): Promise<void> {
  await page.goto(invitePath);
  await expect(
    page.getByRole("heading", { name: "Before we start" }),
  ).toBeVisible();
  await dismissPatientIntro(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Start the interview" }).click();
  await expect(page.getByText(/^Question 1 of \d+$/)).toBeVisible();
}

/** The "Question N of M" counter in the interview header. */
export function questionCounter(page: Page) {
  return page.locator("p").filter({ hasText: /^Question \d+ of \d+$/ });
}

/**
 * Skips every remaining question until the interview closes itself.
 * Waits after each click so the run cannot outrun the server.
 */
export async function skipToCompletion(page: Page): Promise<void> {
  const completed = page.getByRole("heading", { name: COMPLETED_TITLE });

  for (let step = 0; step < 30; step += 1) {
    if (await completed.isVisible()) return;

    const before = await questionCounter(page).innerText();
    await page.getByRole("button", { name: "Skip this question" }).click();

    await expect
      .poll(
        async () => {
          if (await completed.isVisible()) return true;
          const counter = questionCounter(page);
          return (await counter.count()) > 0 && (await counter.innerText()) !== before;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
  }

  throw new Error("interview never reached the completed screen");
}
