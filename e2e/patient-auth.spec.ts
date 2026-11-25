import { expect, test, type Page } from "@playwright/test";
import {
  SEED_PATIENT_EMAIL,
  SEED_PASSWORD,
  clearRateLimits,
  signInPatientViaApi,
} from "./helpers";

/**
 * The form's own error line. `getByRole("alert")` is too broad here: Next's
 * route announcer is an empty `div[role=alert]`, so a role-based locator
 * resolves to two elements and trips strict mode.
 */
function formError(page: Page) {
  return page.locator('p[role="alert"]');
}

// The OTP and login counters live in the database and outlive a run; start
// each test from clean windows so only this run's attempts are counted.
test.beforeEach(async () => {
  await clearRateLimits();
});

/**
 * Phase 1 (ADR-0008): patient accounts. Signup stops at the "code sent"
 * screen — the e2e environment never reads the e-mail, so no test here
 * verifies a code; sign-in uses the seeded, already-verified account.
 */
test("signs up: either lands signed in (verification off) or stops at the code screen", async ({
  page,
}) => {
  const stamp = Date.now();
  const email = `e2e-patient-${stamp}@example.test`;

  await page.goto("/patient/signup");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

  await page.getByLabel("Your name").fill(`E2E Patient ${stamp}`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("e2e-passphrase-123");
  await page.getByRole("button", { name: "Create account" }).click();

  // PATIENT_EMAIL_VERIFICATION=off deployments (the demo server) sign the new
  // patient straight in; everywhere else the code screen is the assertion,
  // since the code only exists in the (fake) e-mail.
  await page.waitForURL(/\/patient(\/verify)?(\?|$)/);
  if (page.url().includes("/patient/verify")) {
    await expect(page.getByRole("heading", { name: "Check your e-mail" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByRole("button", { name: "Verify e-mail" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send a new code" })).toBeVisible();
  } else {
    await expect(page.getByText(/Welcome, E2E Patient/)).toBeVisible();
  }
});

test("refuses a duplicate sign-up with a localized message", async ({ page }) => {
  await page.goto("/patient/signup");
  await page.getByLabel("Your name").fill("Duplicate");
  await page.getByLabel("E-mail").fill(SEED_PATIENT_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill("e2e-passphrase-123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(formError(page)).toHaveText(
    /already exists\. Sign in instead\./,
  );
});

test("signs the seeded patient in and out of the dashboard", async ({ page }) => {
  await page.goto("/patient/login");
  await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();

  await page.getByLabel("E-mail").fill(SEED_PATIENT_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Generous: the first visit to /patient in a cold dev server compiles the page.
  await expect(page).toHaveURL(/\/patient$/, { timeout: 120_000 });
  await expect(page.getByRole("heading", { name: "Welcome, Ahmed Raza" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  // Same cold-dev-server allowance: the first sign-out compiles its API route.
  await expect(page).toHaveURL(/\/patient\/login$/, { timeout: 120_000 });
});

test("rejects a wrong password without revealing which part was wrong", async ({
  page,
}) => {
  await page.goto("/patient/login");
  await page.getByLabel("E-mail").fill(SEED_PATIENT_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(formError(page)).toHaveText(
    /Those details do not match an account\./,
  );
  await expect(page).toHaveURL(/\/patient\/login$/);
});

test("switches the whole screen between the four locales", async ({ page }) => {
  await page.goto("/patient/login");
  await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();

  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page).toHaveURL(/lang=ur/);
  await expect(page.getByRole("heading", { name: "اپنے اکاؤنٹ میں سائن ان کریں" })).toBeVisible();

  await page.getByRole("button", { name: "پښتو" }).click();
  await expect(page).toHaveURL(/lang=ps/);
  await expect(
    page.getByRole("heading", { name: "پخپلې اکاؤنٹ کې سائن ان وکړئ" }),
  ).toBeVisible();

  // Back to English so a reused browser context starts from a known state.
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();
});

test("a patient session reaches the dashboard but not the clinic dashboard", async ({
  page,
}) => {
  await signInPatientViaApi(page.request);

  await page.goto("/patient");
  await expect(page.getByRole("heading", { name: "Welcome, Ahmed Raza" })).toBeVisible();

  // The doctor cookie name is different: a patient cookie must not open /clinic.
  await page.goto("/clinic");
  await expect(page).toHaveURL(/\/clinic\/login$/);
});

test("sends an anonymous visitor to the patient login, not the dashboard", async ({ page }) => {
  await page.goto("/patient");
  await expect(page).toHaveURL(/\/patient\/login$/);
});

test("shows the signed-in patient the doctor directory with specialities", async ({ page }) => {
  await signInPatientViaApi(page.request);
  await page.goto("/patient");

  await expect(page.getByRole("heading", { name: "Doctors" })).toBeVisible();
  // Scoped to the directory section: the booking form's select also offers
  // "Dr. Omar Siddiqui" as an option, and the appointment list repeats the
  // name in another section.
  const directory = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Doctors" }) });
  const row = directory.locator("li").filter({ hasText: "Dr. Omar Siddiqui" });
  await expect(row).toHaveCount(1);
  // The seeded speciality sits next to the name in the same row.
  await expect(row).toContainText("General practice");
});
