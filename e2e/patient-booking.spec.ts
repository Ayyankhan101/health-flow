import { expect, test, type Page } from "@playwright/test";
import { signInPatientViaApi } from "./helpers";

/** The form's own lines; Next's empty route-announcer also claims these roles. */
function formError(page: Page) {
  return page.locator('p[role="alert"]');
}

function formNotice(page: Page) {
  return page.locator('p[role="status"]');
}

function appointmentsList(page: Page) {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Your appointments" }) });
}

/** A `datetime-local` value in the browser's own zone, one day out. */
function tomorrowLocal(): string {
  const when = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T${pad(when.getHours())}:${pad(when.getMinutes())}`;
}

/**
 * Phase 3 (ADR-0008): booking. The signed-in patient picks a doctor from the
 * directory and a future time; the appointment lands on their own list. The
 * seeded account already has one upcoming appointment, so the list is counted
 * around the booking rather than asserted at a fixed size — the database
 * survives between runs.
 */
test("books a doctor from the directory and sees the appointment appear", async ({
  page,
}) => {
  await signInPatientViaApi(page.request);
  await page.goto("/patient");

  await expect(page.getByRole("heading", { name: "Your appointments" })).toBeVisible();
  const list = appointmentsList(page);
  // Direct children only: each row also holds its own step-progress <li>s.
  const before = await list.locator(":scope > ul > li").count();

  await page.getByLabel("Doctor").selectOption({ label: "Dr. Omar Siddiqui" });
  await page.getByLabel("Date and time").fill(tomorrowLocal());
  await page.getByRole("button", { name: "Book", exact: true }).click();

  await expect(formNotice(page)).toHaveText(
    /^Your appointment with Dr\. Omar Siddiqui is booked for /,
  );

  // router.refresh() re-renders the server list; poll so the assertion cannot
  // outrun it.
  await expect.poll(() => list.locator(":scope > ul > li").count()).toBe(before + 1);
});

test("refuses a past time with a localized message", async ({ page }) => {
  await signInPatientViaApi(page.request);
  await page.goto("/patient");

  await page.getByLabel("Doctor").selectOption({ label: "Dr. Omar Siddiqui" });
  await page.getByLabel("Date and time").fill("2020-01-01T10:00");
  await page.getByRole("button", { name: "Book", exact: true }).click();

  await expect(formError(page)).toHaveText("Choose a date and time in the future.");
});

test("requires a patient session, not a doctor one", async ({ request }) => {
  const response = await request.post("/api/patient/bookings", {
    data: {
      doctorId: "00000000-0000-4000-8000-000000000000",
      scheduledFor: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  expect(response.status()).toBe(401);
});
