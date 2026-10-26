import { expect, test } from "@playwright/test";
import { SEED_EMAIL, SEED_PASSWORD, resetDoctorTour, signInViaApi } from "./helpers";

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

test("tours a new doctor once, then remembers it and allows a replay", async ({
  page,
}) => {
  // The flag lives on the doctor row, so a surviving database must be reset
  // for the first-run path to be exercised at all.
  await resetDoctorTour();
  await signInViaApi(page.request);

  await page.goto("/clinic");
  const tour = page.getByRole("dialog");
  await expect(tour).toBeVisible();
  await expect(tour.getByText("Welcome to Healthflow")).toBeVisible();

  // Walking the steps must actually reach the dashboard parts they describe.
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Reports ready")).toBeVisible();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Your appointment list")).toBeVisible();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Create an appointment")).toBeVisible();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Pilot metrics")).toBeVisible();

  // Finishing records the tour on the server; wait for it, or the reload
  // below can race the write and reopen step one.
  const finished = page.waitForResponse(
    (response) => response.url().includes("/api/clinic/tour") && response.ok(),
  );
  await tour.getByRole("button", { name: "Finish tour" }).click();
  await finished;
  await expect(tour).toBeHidden();

  // Finished: the tour must not re-open on the next visit.
  await page.reload();
  await expect(page.getByRole("dialog")).toBeHidden();

  // A doctor can still replay it from the header, and skipping sticks too.
  await page.getByRole("button", { name: "Take the tour" }).click();
  await expect(tour).toBeVisible();
  const skipped = page.waitForResponse(
    (response) => response.url().includes("/api/clinic/tour") && response.ok(),
  );
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await skipped;
  await expect(tour).toBeHidden();
  await page.reload();
  await expect(page.getByRole("dialog")).toBeHidden();
});
