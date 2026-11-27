import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  COMPLETED_TITLE,
  SEED_EMAIL,
  SEED_PASSWORD,
  createInvite,
  dismissDoctorTour,
  questionCounter,
  resetDoctorTour,
  signInViaApi,
  skipToCompletion,
  startInterview,
} from "./helpers";

/**
 * The tour card and its dimming backdrop are `position: fixed`, so an ancestor
 * with a `backdrop-filter` (the clinic header has one) silently becomes their
 * containing block and traps them inside a 68px-tall box. Neither failure is
 * a hidden element, so `toBeVisible` misses both; this checks the geometry
 * that actually reaches the patient's eye.
 */
async function expectFullyOnScreen(page: Page, overlay: Locator) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("the test needs a viewport");

  const box = await overlay.boundingBox();
  expect(box, "the overlay must be laid out").not.toBeNull();
  if (!box) return;

  expect(box.x, "left edge on screen").toBeGreaterThanOrEqual(0);
  expect(box.y, "top edge on screen").toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, "right edge on screen").toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height, "bottom edge on screen").toBeLessThanOrEqual(viewport.height + 1);
}

/**
 * The tour dims the page two different ways: a full-viewport veil when a step
 * has no target, and a spotlight ring whose huge box-shadow floods everything
 * else when it does. Assert on whichever is actually doing the dimming, since
 * a portal or a stray containing block breaks only one of the two.
 */
async function expectBackdropCoversViewport(page: Page) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("the test needs a viewport");

  const dim = await page.evaluate(() => {
    const veil = [...document.querySelectorAll(".fixed.inset-0")].filter(
      (el) => !el.getAttribute("role"),
    );
    // Chromium resolves `100vmax` to px in computed style, so match on the
    // flood itself: a shadow spread far wider than any box it belongs to.
    const rings = [...document.querySelectorAll(".fixed")].filter((el) => {
      const spread = /([\d.]+)px\)?$/.exec(getComputedStyle(el).boxShadow);
      return spread ? Number(spread[1]) > 1000 : false;
    });

    if (veil.length > 0) {
      const rects = veil.map((el) => el.getBoundingClientRect());
      return {
        kind: "veil",
        top: Math.min(...rects.map((r) => r.top)),
        left: Math.min(...rects.map((r) => r.left)),
        bottom: Math.max(...rects.map((r) => r.bottom)),
        right: Math.max(...rects.map((r) => r.right)),
      };
    }
    if (rings.length > 0) {
      // The flood is drawn from the ring's own box, so that box must be laid
      // out on screen for the shadow to reach the far corners.
      const box = rings[0].getBoundingClientRect();
      return {
        kind: "ring",
        top: box.top,
        left: box.left,
        bottom: box.bottom,
        right: box.right,
      };
    }
    return null;
  });

  expect(dim, "a dimming layer must be present").not.toBeNull();
  if (!dim) return;
  expect(dim.top, `${dim.kind} starts on screen`).toBeGreaterThanOrEqual(0);
  expect(dim.left, `${dim.kind} starts on screen`).toBeGreaterThanOrEqual(0);
  expect(dim.bottom, `${dim.kind} reaches the bottom`).toBeLessThanOrEqual(viewport.height + 1);
  expect(dim.right, `${dim.kind} reaches the right`).toBeLessThanOrEqual(viewport.width + 1);
}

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

test("offers a one-tap WhatsApp link only when a phone number was entered", async ({
  page,
}) => {
  await signInViaApi(page.request);
  await page.goto("/clinic/appointments/new");
  await dismissDoctorTour(page);

  await page.getByLabel("Patient first name").fill(`E2E WA ${Date.now()}`);
  await page.getByLabel(/Phone/i).fill("0300 1234567");
  await page.getByRole("button", { name: "Create appointment and link" }).click();

  const whatsapp = page.getByRole("link", { name: "Send on WhatsApp" });
  await expect(whatsapp).toBeVisible();
  await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/923001234567\?text=/);

  await page.goto("/clinic/appointments/new");
  await page.getByLabel("Patient first name").fill(`E2E No WA ${Date.now()}`);
  await page.getByRole("button", { name: "Create appointment and link" }).click();
  await expect(page.getByText("Interview link ready")).toBeVisible();
  await expect(page.getByRole("link", { name: "Send on WhatsApp" })).toHaveCount(0);
});

test("creates an appointment and issues a single-use interview link", async ({
  page,
}) => {
  const patientName = `E2E Patient ${Date.now()}`;

  await signInViaApi(page.request);
  await page.goto("/clinic/appointments/new");
  await dismissDoctorTour(page);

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
  // The spotlight ring glides to each new target over 200ms
  // (`transition-all` in DoctorTour) and the steps below are clicked through
  // faster than that, so the geometry assertions read it mid-flight — the
  // ring's bottom came back 810/850 on a 721px viewport, changing run to
  // run, and only on machines fast enough to outrun the glide. Freeze
  // transitions so every read is the settled position; a ring that is
  // trapped by a containing block or placed off-screen still fails.
  await page.addStyleTag({
    content: "* { transition: none !important; animation: none !important; }",
  });
  const tour = page.getByRole("dialog");
  await expect(tour).toBeVisible();
  await expect(tour.getByText("Welcome to Healthflow")).toBeVisible();
  await expectFullyOnScreen(page, tour);
  await expectBackdropCoversViewport(page);

  // Walking the steps must actually reach the dashboard parts they describe.
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Reports ready")).toBeVisible();
  await expectFullyOnScreen(page, tour);
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Your appointment list")).toBeVisible();
  await expectFullyOnScreen(page, tour);
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Create an appointment")).toBeVisible();
  await expectFullyOnScreen(page, tour);
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByText("Pilot metrics")).toBeVisible();
  await expectFullyOnScreen(page, tour);
  await expectBackdropCoversViewport(page);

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
  await expectFullyOnScreen(page, tour);
  const skipped = page.waitForResponse(
    (response) => response.url().includes("/api/clinic/tour") && response.ok(),
  );
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await skipped;
  await expect(tour).toBeHidden();
  await page.reload();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("corrects a report item and marks the report as reviewed", async ({ page }) => {
  const patientName = `E2E Correction ${Date.now()}`;
  const complaint = "Four days of fever and a sore throat";
  const corrected = "Started on Thursday, still sore tonight";
  const reason = "Patient rang back to add the onset";

  await signInViaApi(page.request);
  const invitePath = await createInvite(page.request, patientName);

  // Answer question one for real and skip the rest, so the report holds one
  // item quoted from the patient and everything else explicitly unanswered.
  await startInterview(page, invitePath);
  await page.getByLabel("Type instead").fill(complaint);
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(questionCounter(page)).toHaveText(/^Question 2 of \d+$/);
  await skipToCompletion(page);
  await expect(page.getByRole("heading", { name: COMPLETED_TITLE })).toBeVisible();

  // Open the freshly assembled report from the dashboard.
  await page.goto("/clinic");
  await dismissDoctorTour(page);
  const row = page.locator("li", { hasText: patientName });
  await expect(row.getByText("Report ready")).toBeVisible();
  await row.getByRole("link", { name: "Open report" }).click();
  await expect(page).toHaveURL(/\/clinic\/reports\//);

  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as reviewed" })).toBeVisible();

  // The answered complaint is quoted from the patient's own words, and the
  // question that was never asked is labelled rather than filled in.
  const complaintRow = page.locator("div.border-b", { hasText: "Main complaint" });
  await expect(complaintRow.getByText(`“${complaint}”`)).toBeVisible();
  const onsetRow = page.locator("div.border-b", { hasText: "When it started" });
  await expect(onsetRow.getByText("Not provided", { exact: true })).toBeVisible();
  await expect(onsetRow.getByText("not provided", { exact: true })).toBeVisible();

  const chipValue = async (label: string) => {
    const text = await page.getByText(new RegExp(`^\\d+ ${label}$`)).innerText();
    return Number.parseInt(text, 10);
  };
  const verifiedBefore = await chipValue("verified");
  const missingBefore = await chipValue("not provided");

  // Correct the unanswered item with what the patient said in clinic.
  await onsetRow.getByRole("button", { name: "correct" }).click();
  await expect(page.getByLabel("Corrected value")).toHaveValue("Not provided");
  await page.getByLabel("Corrected value").fill(corrected);
  await page.getByLabel("Reason for the correction").fill(reason);
  await page.getByRole("button", { name: "Save correction" }).click();

  // The row carries the doctor's value, the reason and a verified badge...
  await expect(onsetRow.getByText(corrected, { exact: true })).toBeVisible();
  await expect(onsetRow).toContainText(`Corrected to “${corrected}” — ${reason}`);
  await expect(onsetRow.getByText("verified", { exact: true })).toBeVisible();

  // ...and the quality snapshot counts it, not just the row itself.
  await expect.poll(() => chipValue("verified")).toBe(verifiedBefore + 1);
  await expect.poll(() => chipValue("not provided")).toBe(missingBefore - 1);

  // Correcting one answer must not disturb another patient's own words.
  await expect(complaintRow.getByText(`“${complaint}”`)).toBeVisible();
  await expect(complaintRow.getByText(corrected, { exact: true })).toHaveCount(0);

  // Close the report out.
  await page.getByRole("button", { name: "Mark as reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as reviewed" })).toHaveCount(0);

  // Both writes live in the database, not in the view: a reload keeps them.
  await page.reload();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
  await expect(onsetRow).toContainText(`Corrected to “${corrected}” — ${reason}`);
  await expect(complaintRow.getByText(`“${complaint}”`)).toBeVisible();
});

test("toggles the theme, keeps it across reloads, and honors the OS default", async ({
  page,
}) => {
  await signInViaApi(page.request);
  await page.goto("/clinic");
  await dismissDoctorTour(page);

  const html = page.locator("html");
  const toggle = page.getByRole("button", { name: /theme/ });

  // First visit with no stored choice follows the OS (Playwright defaults to
  // a light color scheme), so the page must start without the dark class.
  await expect(html).not.toHaveClass(/dark/);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");

  // One click flips <html> to dark and is announced to screen readers.
  await toggle.click();
  await expect(html).toHaveClass(/dark/);
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light theme");

  // The choice survives a reload (localStorage, not session state)...
  await page.reload();
  await expect(html).toHaveClass(/dark/);

  // ...and toggling back persists just the same.
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);
});

test.describe("OS dark preference", () => {
  test.use({ colorScheme: "dark" });

  test("follows prefers-color-scheme on the first visit", async ({ page }) => {
    await signInViaApi(page.request);
    await page.goto("/clinic");
    await expect(page.locator("html")).toHaveClass(/dark/);
  });
});

test("lets the clinic admin set the number patients can call", async ({ page }) => {
  await signInViaApi(page.request);
  await page.goto("/clinic/settings");
  const field = page.getByLabel("Clinic phone number");
  await field.fill("021 111 222 333");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const invitePath = await createInvite(page.request, `E2E Call ${Date.now()}`);
  await startInterview(page, invitePath);
  await page.getByRole("button", { name: "Stop the interview" }).click();
  await page.getByRole("button", { name: "Yes, stop" }).click();
  await expect(page.getByRole("link", { name: /Call the clinic/ })).toHaveAttribute(
    "href",
    "tel:021111222333",
  );
});
