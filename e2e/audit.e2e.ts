/** Faults found by using the whole app, each seen to fail before it was fixed. */
import "./env";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, rateLimit } from "@/db/schema";
import { errorText } from "@/i18n/app";
import { grantConsent, withdrawConsent } from "@/lib/server/consent";
import { notify } from "@/lib/server/notifications";
import {
  PASSWORD,
  aDoctor,
  aVisit,
  finishQuestions,
  registerAndVerify,
  signIn,
  t,
} from "./fixtures";

const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";
const HOUR = 60 * 60_000;

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

async function patientSignsIn(page: Page, email: string) {
  await signIn(page, email);
  await expect(page).not.toHaveURL(/\/signin$/);
}

const moveTo = (id: string, startsAt: Date) =>
  db.update(appointment).set({ startsAt }).where(eq(appointment.id, id));

test("a visit offers the patient only what still works", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await patientSignsIn(page, visit.email);
  const join = page.getByRole("link", { name: t("join") });
  const move = page.getByRole("button", { name: t("reschedule") });
  const cancel = page.getByRole("button", { name: t("cancel") });

  // Days ahead there is no call to join yet: the page says when it opens.
  await moveTo(visit.id, new Date(Date.now() + 24 * HOUR));
  await page.goto("/appointments");
  await expect(join).toHaveCount(0);
  await expect(page.getByText("The call opens at")).toBeVisible();
  await expect(move).toHaveCount(1);
  await expect(cancel).toHaveCount(1);

  // Inside the last two hours the time can no longer be changed.
  await moveTo(visit.id, new Date(Date.now() + HOUR));
  await page.reload();
  await expect(join).toHaveCount(0);
  await expect(move).toHaveCount(0);
  await expect(cancel).toHaveCount(1);

  // The call opens ten minutes before the start.
  await moveTo(visit.id, new Date(Date.now() + 5 * 60_000));
  await page.reload();
  await expect(join).toHaveCount(1);
  await expect(page.getByText("The call opens at")).toHaveCount(0);
  await expect(move).toHaveCount(0);
  await expect(cancel).toHaveCount(1);

  // Long over, and the doctor has not closed it yet.
  await moveTo(visit.id, new Date(Date.now() - 48 * HOUR));
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(join).toHaveCount(0);
  await expect(move).toHaveCount(0);
  await expect(cancel).toHaveCount(0);

  // The page of a visit that has a fee follows the same rule.
  await page.goto(`/appointments/${visit.id}`);
  await expect(page.getByRole("heading", { name: t("visitTitle") })).toBeVisible();
  await expect(join).toHaveCount(0);
});

test("a doctor closes a visit that is over, and is not sent to its call", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await moveTo(visit.id, new Date(Date.now() - 48 * HOUR));
  await signIn(page, doctor.email, "/dashboard");
  await page.goto(`/appointments/${visit.id}`);
  await expect(page.getByRole("button", { name: "Mark missed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel visit" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Join the call" })).toHaveCount(0);
});

test("the camera goes off when the patient leaves before the call began", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await moveTo(visit.id, new Date());
  await patientSignsIn(page, visit.email);
  // The camera question stays open until the test answers it.
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    const seen = window as unknown as { answer: () => void; tracks: MediaStreamTrack[] };
    seen.tracks = [];
    devices.getUserMedia = async (wanted) => {
      await new Promise<void>((resolve) => (seen.answer = resolve));
      const stream = await real(wanted);
      seen.tracks.push(...stream.getTracks());
      return stream;
    };
  });
  const tracks = () =>
    page.evaluate(() =>
      (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map(
        (track) => track.readyState,
      ),
    );
  const answer = () =>
    page.evaluate(() => (window as unknown as { answer: () => void }).answer());
  const leave = async () => {
    await page.getByRole("link", { name: t("navAppointments"), exact: true }).click();
    await expect(page).toHaveURL(/\/appointments$/);
  };

  await page.goto(`/appointments/${visit.id}/call`);
  await page.getByRole("button", { name: t("joinCall") }).click();
  await leave();
  await answer();
  await expect.poll(tracks).toEqual(["ended", "ended"]);

  // The same when the camera is on and the server has not answered yet.
  await page.goto(`/appointments/${visit.id}/call`);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/call", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await held;
    await route.continue().catch(() => {});
  });
  await page.getByRole("button", { name: t("joinCall") }).click();
  await answer();
  await expect.poll(tracks).toEqual(["live", "live"]);
  await leave();
  release();
  await expect.poll(tracks).toEqual(["ended", "ended"]);
});

test("a notice that arrives after the bell was opened shows its dot", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, doctor.email, "/dashboard");
  const dot = page.locator(".bell .dot");
  await expect(dot).toBeVisible();
  const arrives = () =>
    db.transaction((tx) =>
      notify(tx, {
        userId: doctor.id,
        kind: "appointment_cancelled",
        appointmentId: visit.id,
      }),
    );
  // This one is not in the list on screen yet, so opening the list has not shown it.
  await arrives();
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/notifications"));
  await page.getByRole("button", { name: t("notifications") }).click();
  expect((await saved).ok()).toBe(true);
  await expect(dot).toHaveCount(0);
  // Refreshes the page's data without loading the page again.
  await page.getByRole("button", { name: t("darkMode") }).click();
  await expect(dot).toBeVisible();

  await page.getByRole("button", { name: t("notifications") }).click();
  await expect(dot).toHaveCount(0);
  await arrives();
  await page.getByRole("button", { name: t("lightMode") }).click();
  await expect(dot).toBeVisible();
});

test("a doctor's lists keep their arrow off the text when the site is in Urdu", async ({
  page,
}) => {
  const doctor = await aDoctor();
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/profile");
  const arrow = () =>
    page
      .getByLabel("Gender")
      .evaluate((select) => getComputedStyle(select).backgroundPosition);
  const inEnglish = await arrow();
  await page.context().addCookies([{ name: "hf_lang", value: "ur", url: page.url() }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await arrow()).toBe(inEnglish);
});

test("permission taken back in another tab is asked for again", async ({ page }) => {
  const patientId = await registerAndVerify(page);
  await grantConsent(patientId, { locale: "en" });
  await page.goto("/intake");
  const box = page.getByRole("checkbox", { name: t("consentLabel") });
  const answer = page.getByPlaceholder(t("answer"));
  await page.getByLabel(t("ownWords")).fill("I have a cough.");
  await page.getByRole("button", { name: t("continue") }).click();
  await answer.fill("for two days");
  await expect(box).toHaveCount(0);

  await withdrawConsent(patientId);
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(page.getByText(errorText("en", "consent_required"))).toBeVisible();
  await expect(answer).toHaveValue("for two days");
  await box.check();
  await page.getByRole("button", { name: t("send"), exact: true }).click();
  await expect(answer).toHaveValue("");
  await expect(box).toHaveCount(0);

  // The finished summary asks in the same way.
  const approve = await finishQuestions(page);
  await withdrawConsent(patientId);
  await approve.click();
  await expect(page.getByText(errorText("en", "consent_required"))).toBeVisible();
  await box.check();
  await approve.click();
  await expect(page).toHaveURL(/\/report\/[^/]+\?appointment=none$/);
  await expect(page.getByText(t("submitted"), { exact: true })).toBeVisible();
});

test("permission is taken back and given again in the profile", async ({ page }) => {
  const patientId = await registerAndVerify(page);
  await grantConsent(patientId, { locale: "en" });
  await page.goto("/profile");
  const takeBack = page.getByRole("button", { name: t("withdrawConsent") });
  await takeBack.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("withdrawConsent") })
    .click();
  await expect(page.getByText(t("consentNotGiven"))).toBeVisible();
  await expect(page.getByText(t("consentLabel"))).toBeVisible();

  await page.getByRole("button", { name: t("giveConsent"), exact: true }).click();
  await expect(page.getByText(t("consentGiven"))).toBeVisible();
  await expect(takeBack).toBeVisible();
});

test("marking a report as reviewed takes the correction being written with it", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, doctor.email, "/dashboard");
  await page.goto(`/appointments/${visit.id}`);
  const correct = page.locator("details", { hasText: "Correct a line" });
  await correct.locator("summary").click();
  const line = correct.getByRole("textbox").first();
  await line.fill("Dry cough, mostly at night");
  // Closed again, so the reason that is missing would not be seen.
  await correct.locator("summary").click();
  await expect(line).toBeHidden();

  const review = page.getByRole("button", { name: "Mark as reviewed", exact: true });
  await review.click();
  const reason = correct.getByLabel("Reason for this correction");
  await expect(reason).toBeFocused();
  await expect(page.getByText("Not yet reviewed by doctor")).toBeVisible();

  await reason.fill("Said on the phone");
  await review.click();
  await expect(page.getByText("Reviewed by doctor", { exact: true })).toBeVisible();
  await expect(page.getByText("Reason: Said on the phone")).toBeVisible();
  await expect(line).toHaveValue("Dry cough, mostly at night");
  // Nothing is left to save, and the button must not say otherwise.
  const save = correct.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await line.fill("Dry cough at night");
  await expect(save).toBeEnabled();
});

test("a document that cannot be read says so and can be tried again", async ({
  page,
}) => {
  const tag = Date.now().toString(36);
  await page.goto("/join");
  await page.getByLabel(t("fullName")).fill(`Dr. Unreadable ${tag}`);
  await page.getByLabel(t("email")).fill(`unreadable-${tag}@example.test`);
  await page.getByLabel(t("password"), { exact: true }).fill(PASSWORD);
  await page.getByLabel("Specialty").selectOption("General Physician");
  await page.getByLabel("City").fill("Swat");
  await page.getByLabel("Qualifications").fill("MBBS");
  await page.getByLabel("PMDC registration number").fill(`UNREAD-${tag}`);
  await page.getByLabel("Languages spoken").fill("Pashto");
  await page.getByLabel("Years of experience").fill("4");
  await page.getByRole("button", { name: t("register") }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  // As when the file was moved or deleted after it was chosen.
  await page.addInitScript(() => {
    FileReader.prototype.readAsDataURL = function () {
      setTimeout(() => this.dispatchEvent(new ProgressEvent("error")));
    };
  });
  await page.goto("/profile");
  await page.getByLabel(/Add a document/).setInputFiles({
    name: "licence.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 licence"),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: errorText("en", "invalid_document") }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload" })).toBeEnabled();
});
