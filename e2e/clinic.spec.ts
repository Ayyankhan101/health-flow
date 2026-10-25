import { expect, test } from "@playwright/test";
import { SEED_EMAIL, SEED_PASSWORD, signInViaApi } from "./helpers";

test("rejects a wrong password, then signs the clinic in", async ({ page }) => {
  await page.goto("/clinic/login");
  await page.getByLabel("E-mail").fill(SEED_EMAIL);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByText("Those details did not match an active account."),
  ).toBeVisible();

  await page.getByLabel("Password").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/clinic$/);
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "New appointment" }),
  ).toBeVisible();
});

test("creates an appointment and issues a single-use interview link", async ({
  page,
}) => {
  const patientName = `E2E Patient ${Date.now()}`;

  await signInViaApi(page.request);
  await page.goto("/clinic/appointments/new");

  await page.getByLabel("Patient first name").fill(patientName);
  await page
    .getByRole("button", { name: "Create appointment and link" })
    .click();

  await expect(page.getByText("Interview link ready")).toBeVisible();
  const inviteUrl = page.locator("p.font-mono").first();
  await expect(inviteUrl).toContainText("/i/");

  const invitePath = new URL((await inviteUrl.innerText()).trim()).pathname;

  // The new appointment is listed on the dashboard awaiting its interview.
  await page.goto("/clinic");
  const row = page.locator("li", { hasText: patientName });
  await expect(row).toBeVisible();
  await expect(row.getByText("Link sent")).toBeVisible();

  // An unopened invitation reaches the consent gate, not the interview.
  await page.goto(invitePath);
  await expect(
    page.getByRole("heading", { name: "Before we start" }),
  ).toBeVisible();
});
