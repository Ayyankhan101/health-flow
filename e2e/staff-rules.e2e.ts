/** What the doctor's and the administrator's screens allow and refuse. Patients' work is set up directly. */
import { ORIGIN } from "./env";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, rateLimit, symptomSubmission } from "@/db/schema";
import { errorText } from "@/i18n/app";
import { bookAppointment, cancelAppointment } from "@/lib/server/appointments";
import { finishConsultation } from "@/lib/server/consultation";
import { freeSlots } from "@/lib/server/doctors";
import { startIntake } from "@/lib/server/intake";
import { payForVisit } from "@/lib/server/payment";
import { updatePatientProfile } from "@/lib/server/profile";
import { reviewReport } from "@/lib/server/review";
import {
  PASSWORD,
  aDoctor,
  aVisit,
  anAdmin,
  bookVisit,
  openRecords,
  openVisit,
  registerAndVerify,
  signIn,
  t,
} from "./fixtures";

// Complete enough that the interview asks nothing more.
const WORDS =
  "I have a ZQSYMPTOM cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

/** The same words with another marker, to tell one visit from another on a page. */
const saying = (marker: string) => WORDS.replace("ZQSYMPTOM", marker);

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

/** Presses a button that asks first, and answers yes. */
async function confirm(
  page: Page,
  scope: ReturnType<Page["getByRole"]>,
  button: string,
  question: string,
  reason?: string,
) {
  await scope.getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: question });
  if (reason) await dialog.getByRole("textbox").fill(reason);
  // The dialog closes before the change is saved, so a page opened next can miss it.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() !== "GET" && response.url().includes("/api/"),
  );
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await saved;
  await expect(dialog).toHaveCount(0);
}

async function upload(page: Page, name: string) {
  await page.getByLabel(/Add a document/).setInputFiles({
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 licence"),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();
}

test("a doctor applies, is rejected, resubmits, is approved and opens times", async ({
  page,
  browser,
}) => {
  const tag = Date.now().toString(36);
  const name = `Dr. Applicant ${tag}`;
  await page.goto("/join");
  await page.getByLabel(t("fullName")).fill(name);
  await page.getByLabel(t("email")).fill(`apply-${tag}@example.test`);
  await page.getByLabel(t("password"), { exact: true }).fill(PASSWORD);
  await page.getByLabel("Specialty").selectOption("General Physician");
  await page.getByLabel("City").fill("Peshawar");
  await page.getByLabel("Qualifications").fill("MBBS");
  await page.getByLabel("PMDC registration number").fill(`E2E-${tag}`);
  await page.getByLabel("Languages spoken").fill("English");
  await page.getByLabel("Years of experience").fill("4");
  await page.getByRole("button", { name: t("register") }).click();
  await expect(page.getByText("Verification: pending")).toBeVisible();

  await page.goto("/availability");
  await expect(
    page.getByText("You can open times once an administrator has verified you."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Open these times" })).toHaveCount(0);
  await page.goto("/profile");
  await upload(page, "licence.pdf");

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, (await anAdmin()).email, "/admin");
  await admin.goto("/admin/doctors");
  const card = admin.getByRole("article").filter({ hasText: name });
  await expect(card).toContainText(`E2E-${tag}`);
  const href = await card.getByRole("link", { name: "licence.pdf" }).getAttribute("href");
  expect((await admin.request.get(href!)).status()).toBe(200);
  await confirm(admin, card, "Reject", `Reject ${name}?`, "The scan is unreadable.");
  await expect(card).toContainText("rejected");

  await page.reload();
  await expect(page.getByText("Reason: The scan is unreadable.")).toBeVisible();
  await upload(page, "clearer.pdf");
  await expect(page.getByText("Verification: pending")).toBeVisible();

  await admin.reload();
  await confirm(admin, card, "Approve", `Approve ${name}?`);
  await expect(card).toContainText("approved");

  await page.reload();
  await expect(page.getByLabel("Specialty")).toBeDisabled();
  await expect(page.getByLabel("Qualifications")).toBeDisabled();
  await page.goto("/availability");
  const tomorrow = new Date(Date.now() + 24 * 60 * 60_000).toISOString().slice(0, 10);
  await page.getByLabel("Date").fill(tomorrow);
  await page.getByLabel("First time (PKT)").fill("10:00");
  await page.getByLabel("Visits in a row").fill("2");
  await page.getByRole("button", { name: "Open these times" }).click();
  const remove = page.getByRole("button", { name: "Remove" });
  await expect(remove).toHaveCount(2);
  await remove.first().click();
  await expect(remove).toHaveCount(1);
});

test("a suspended doctor is told why and can open no times", async ({
  page,
  browser,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/appointments");

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, (await anAdmin()).email, "/admin");
  await admin.goto("/admin/doctors");
  const card = admin.getByRole("article").filter({ hasText: doctor.name });
  await confirm(
    admin,
    card,
    "Suspend",
    `Suspend ${doctor.name}?`,
    "Licence has expired.",
  );
  await expect(card).toContainText("suspended");
  await admin.goto("/admin/appointments");
  await expect(admin.getByRole("row").filter({ hasText: visit.name })).toContainText(
    /cancelled/i,
  );

  await page.reload();
  await expect(page.getByText("Reason: Licence has expired.")).toBeVisible();
  await page.goto("/availability");
  await expect(
    page.getByText("You can open times once an administrator has verified you."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Open these times" })).toHaveCount(0);
});

test("a doctor reviews a report, holds the visit and records it", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/appointments");
  await page
    .getByRole("row")
    .filter({ hasText: visit.name })
    .getByRole("link", { name: "Open" })
    .click();
  await expect(page.getByRole("heading", { name: visit.name })).toBeVisible();
  // What the other tests look for is really on the treating doctor's page.
  await expect(page.locator("body")).toContainText("ZQSYMPTOM");

  // A changed line is not saved until it has a reason.
  const correct = page.locator("details", { hasText: "Correct a line" });
  await correct.locator("summary").click();
  await correct.getByRole("textbox").first().fill("Headache, mostly in the evening");
  const reason = correct.getByLabel("Reason for this correction");
  const save = correct.getByRole("button", { name: "Save and mark as reviewed" });
  await save.click();
  await expect(reason).toBeFocused();
  await expect(page.getByText("Report reviewed.")).toHaveCount(0);
  await reason.fill("Clarified on reading");
  await save.click();
  await expect(page.getByText("Reviewed by doctor", { exact: true })).toBeVisible();

  // The call opens ten minutes before the booked time, so bring the time to now.
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, visit.id));
  await page.reload();
  await expect(page.locator(".complaint mark")).toHaveText(
    "Headache, mostly in the evening",
  );
  await expect(page.getByText("Reason: Clarified on reading")).toBeVisible();
  await page.getByRole("link", { name: "Join the call" }).click();
  await page.getByRole("button", { name: t("joinCall") }).click();
  await page.getByRole("button", { name: t("leaveCall") }).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${visit.id}$`));

  await page.getByLabel("Consultation notes").fill("Rest and drink water.");
  await page.getByRole("button", { name: "Add a medicine" }).click();
  await page.getByLabel("Medicine", { exact: true }).fill("Sample tablet");
  await page.getByLabel("Dose").fill("1");
  await page.getByLabel("Frequency").fill("daily");
  await page.getByLabel("Duration", { exact: true }).fill("2 days");
  await page.getByRole("button", { name: "Complete the consultation" }).click();

  await page.getByLabel("Consultation notes").fill("Rest, and return if it lasts.");
  await page.getByRole("button", { name: "Save corrected notes" }).click();
  await expect(page.getByText("Notes saved.")).toBeVisible();
  await page.getByLabel("Dose").fill("2");
  await page.getByRole("button", { name: "Issue updated prescription" }).click();
  await expect(page.getByText("Prescription issued.")).toBeVisible();

  await page.getByRole("link", { name: "Patient history" }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${visit.patientId}$`));
  await expect(page.getByText("Rest, and return if it lasts.")).toBeVisible();
  await expect(page.getByText("Rest and drink water.")).toHaveCount(0);
  const medicine = page.getByRole("row").filter({ hasText: "Sample tablet" });
  await expect(medicine.getByRole("cell", { name: "2", exact: true })).toBeVisible();
});

test("a doctor reads in English what a patient wrote in Urdu", async ({ page }) => {
  // The stand-in reader needs the English to have nothing left to ask.
  const words = `مجھے دو دن سے کھانسی ہے۔ ${WORDS}`;
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, words);
  await signIn(page, doctor.email, "/dashboard");
  await page.goto(`/appointments/${visit.id}`);
  const english = page.getByText("Stand-in translation 1").first();
  const button = page.getByRole("button", { name: "Translate to English" });
  await expect(english).toBeVisible();
  await expect(page.getByText("Translated by computer").first()).toBeVisible();
  await expect(page.locator("body")).toContainText(words);
  await expect(button).toHaveCount(0);

  // As it is when the service did not answer while the patient sent the report.
  await db
    .update(symptomSubmission)
    .set({ englishCipher: null })
    .where(eq(symptomSubmission.patientId, visit.patientId));
  await page.reload();
  await expect(page.getByText("Not in English yet").first()).toBeVisible();
  await expect(english).toHaveCount(0);
  await button.click();
  await expect(english).toBeVisible();
  await expect(button).toHaveCount(0);
  await expect(page.locator("body")).toContainText(words);

  // The patient checks their own words, so their page stays as they wrote it.
  await page.context().clearCookies();
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);
  await openRecords(page);
  await expect(page.locator("body")).toContainText(words);
  await expect(page.getByText("Stand-in translation")).toHaveCount(0);
});

test("a doctor sees other doctors' visits until the appointment ends, the patient always", async ({
  page,
}) => {
  const first = await aDoctor();
  const second = await aDoctor();
  const visit = await aVisit(first.id, WORDS);
  const now = new Date();
  await db.update(appointment).set({ startsAt: now }).where(eq(appointment.id, visit.id));
  await reviewReport(first.id, visit.id, {});
  await finishConsultation(first.id, visit.id, { notes: "ZQFIRST notes." }, now);

  const [slot] = await freeSlots(second.id);
  const { id } = await bookAppointment(visit.patientId, { slotId: slot!.id });
  await payForVisit(visit.patientId, id);

  await signIn(page, second.email, "/dashboard");
  await updatePatientProfile(visit.patientId, {
    fullName: visit.name,
    knownConditions: "ZQKNOWN since childhood",
  });
  await page.goto(`/appointments/${id}`);
  await expect(page.getByText("ZQKNOWN since childhood")).toBeVisible();
  await page.getByRole("link", { name: "Patient history" }).click();
  await expect(page.getByText("ZQFIRST notes.")).toBeVisible();
  await expect(page.getByText(/close when your appointment ends/)).toBeVisible();
  // How to reach the patient is not the doctor's to see, nowhere in what the page sends.
  const sentPage = await page.request.get(`/patients/${visit.patientId}`);
  const source = await sentPage.text();
  expect(source).toContain("ZQFIRST notes.");
  expect(source).not.toContain(visit.email);
  // The facts on top of the history are shown as well, while the appointment is open.
  await expect(
    page.locator("dl.person-facts").getByText("ZQKNOWN since childhood"),
  ).toBeVisible();

  await db.update(appointment).set({ startsAt: now }).where(eq(appointment.id, id));
  await page.goto(`/appointments/${id}`);
  await page.getByLabel("Consultation notes").fill("ZQSECOND notes.");
  await page.getByRole("button", { name: "Complete the consultation" }).click();
  await expect(page.getByText("Consultation completed.")).toBeVisible();
  await expect(page.getByText("Shown only until the appointment ends.")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ZQKNOWN");
  await page.goto(`/patients/${visit.patientId}`);
  await expect(page.getByText("ZQSECOND notes.")).toBeVisible();
  await expect(page.getByText(/Only your own completed visits are shown/)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ZQFIRST");
  // Said first, so that the absence below is not only a page that has not loaded.
  await expect(
    page.locator("dl.person-facts").getByText("Shown only until the appointment ends."),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ZQKNOWN");

  await page.context().clearCookies();
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);
  await openRecords(page);
  // Both visits began at the same time, so either one can be the open one.
  await expect(page.locator("details.visit-row[open]")).toHaveCount(1);
  await openVisit(page, "ZQFIRST notes.");
  await openVisit(page, "ZQSECOND notes.");
  await expect(page.getByText("ZQFIRST notes.")).toBeVisible();
  await expect(page.getByText("ZQSECOND notes.")).toBeVisible();
});

test("the health records page shows nothing before the password", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);

  // What the server sends, not only what is on the screen.
  const sent = await (await page.request.get("/records")).text();
  expect(sent).toContain(t("recordsPassword"));
  for (const kept of ["ZQSYMPTOM", doctor.name, t("logAccountCreated")]) {
    expect(sent).not.toContain(kept);
  }

  await page.goto("/records");
  const locked = async () => {
    await expect(page.getByLabel(t("password"))).toBeVisible();
    await expect(page.locator("main")).not.toContainText("ZQSYMPTOM");
  };
  await page.getByLabel(t("password")).fill("not-the-password");
  await page.getByRole("button", { name: t("recordsOpen") }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    errorText("en", "wrong_password"),
  );
  await locked();

  await openRecords(page);
  await expect(page.getByRole("heading", { name: t("navRecords") })).toBeFocused();
  // The visit is still to come, and is on the list all the same.
  await expect(page.getByRole("heading", { name: doctor.name })).toBeVisible();
  await expect(page.locator("main")).toContainText("ZQSYMPTOM");

  await page.getByRole("button", { name: t("close") }).click();
  await locked();

  // Going to another page and back asks again.
  await openRecords(page);
  await page.getByRole("link", { name: t("openAnswers") }).click();
  await expect(page).toHaveURL(/\/report\//);
  // The password for the records does not open a summary on its own page.
  await expect(page.getByText(t("reportPassword"))).toBeVisible();
  await locked();
  await page.goBack();
  await expect(page).toHaveURL(/\/records$/);
  await locked();
});

test("a patient removes a draft from the opened health records", async ({ page }) => {
  const patientId = await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await page.getByRole("textbox", { name: t("ownWords") }).fill("ZQDRAFT cough");
  await page.getByRole("button", { name: t("continue") }).click();
  await expect(page.locator("#follow-up-answer")).toBeVisible();

  await openRecords(page);
  await expect(page.locator("main")).toContainText("ZQDRAFT");
  await confirm(page, page.locator("main"), t("removeDraft"), t("removeDraftAsk"));
  // The list stays open, without the password a second time.
  await expect(page.locator("main")).not.toContainText("ZQDRAFT");
  await expect(page.getByText(t("logAccountCreated"))).toBeVisible();
  await expect(page.getByText(t("noRecords"))).toBeVisible();
  expect(
    await db.$count(symptomSubmission, eq(symptomSubmission.patientId, patientId)),
  ).toBe(0);
});

test("a patient finds each visit and answer in its group on the health records", async ({
  page,
}) => {
  const past = await aDoctor();
  const gone = await aDoctor();
  const coming = await aDoctor();
  const visit = await aVisit(past.id, saying("ZQPAST"));
  const now = new Date();
  await db.update(appointment).set({ startsAt: now }).where(eq(appointment.id, visit.id));
  await reviewReport(past.id, visit.id, {});
  await finishConsultation(past.id, visit.id, { notes: "ZQPAST notes." }, now);
  // The cancelled visit goes first: the booked one takes the same time of day.
  const cancelled = await bookVisit(visit.patientId, gone.id);
  await cancelAppointment({ id: visit.patientId, role: "patient" }, cancelled.id);
  await bookVisit(visit.patientId, coming.id, saying("ZQCOMING"));
  // Last, because a new draft replaces the one before it.
  await startIntake(visit.patientId, { description: saying("ZQDRAFT"), locale: "en" });

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);
  await openRecords(page);
  const main = page.locator("main");
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth);

  // One of each, in this order. Answers inside a booked visit are not a group of their own.
  const kinds = ["booked-row", "answers-row", "visit-row", "other-entries"];
  const order = await main
    .locator(
      "article.booked-row, article.answers-row, details.visit-row, details.other-entries",
    )
    .evaluateAll(
      (rows, names) =>
        rows
          .filter((row) => !row.parentElement?.closest("article.booked-row"))
          .map((row) => names.find((name) => row.classList.contains(name))),
      kinds,
    );
  expect(order).toEqual(kinds);

  // The titles and what belongs under them come in the same order.
  const text = (await main.innerText()).toLowerCase();
  const places = [
    t("bookedVisits"),
    coming.name,
    t("unsentAnswers"),
    "ZQDRAFT",
    t("pastVisits"),
    "ZQPAST notes.",
    t("otherEntries"),
  ].map((part) => text.indexOf(part.toLowerCase()));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));

  const booked = main.locator("article.booked-row");
  await expect(booked.getByRole("heading", { name: coming.name })).toBeVisible();
  await expect(
    booked.getByRole("link", { name: t("openAnswers"), exact: true }),
  ).toHaveAttribute("href", /^\/report\/[\w-]+$/);
  const draft = main.locator("article.answers-row", { hasText: "ZQDRAFT" });
  await expect(
    draft.getByRole("link", { name: t("continueAnswers"), exact: true }),
  ).toBeVisible();
  await expect(
    draft.getByRole("button", { name: t("removeDraft"), exact: true }),
  ).toBeVisible();

  // The cancelled visit waits in the closed list until it is pressed.
  const others = main.locator("details.other-entries");
  const summary = others.locator(":scope > summary");
  await expect(summary).toContainText(t("otherEntries"));
  await expect(main.getByText(gone.name).filter({ visible: true })).toHaveCount(0);
  expect(await sideways()).toBeLessThanOrEqual(390);
  await summary.click();
  await expect(others.getByText(gone.name).first()).toBeVisible();
  // Only the cancelled visit: the answers a visit shows do not stand here as well.
  await expect(others.locator("article")).toHaveCount(1);
  await expect(others.getByText(t("statusCancelled"), { exact: true })).toBeVisible();
  expect(await sideways()).toBeLessThanOrEqual(390);
});

test("a patient opens their whole record on their profile with their password", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  const now = new Date();
  await db.update(appointment).set({ startsAt: now }).where(eq(appointment.id, visit.id));
  await reviewReport(doctor.id, visit.id, {});
  await finishConsultation(doctor.id, visit.id, { notes: "ZQWHOLE notes." }, now);
  // A visit the day before, so that the record has two and the older one stands first.
  const before = new Date(now.getTime() - 24 * 60 * 60_000);
  const { id: earlier } = await bookVisit(visit.patientId, doctor.id);
  await db
    .update(appointment)
    .set({ startsAt: before })
    .where(eq(appointment.id, earlier));
  await finishConsultation(
    doctor.id,
    earlier,
    { notes: "ZQWHOLE earlier notes." },
    before,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);
  await page.goto("/profile");
  const box = page.getByRole("region", { name: t("wholeRecordTitle") });
  const closed = async () => {
    await expect(box.getByLabel(t("password"))).toBeVisible();
    await expect(page.locator("body")).not.toContainText("ZQWHOLE");
  };
  const open = async (password: string) => {
    await box.getByLabel(t("password")).fill(password);
    await box.getByRole("button", { name: t("wholeRecordOpen") }).click();
  };
  await closed();
  await open("not-the-password");
  await expect(box.getByRole("alert")).toHaveText(errorText("en", "wrong_password"));
  await closed();

  await open(PASSWORD);
  await expect(box.getByRole("heading", { name: t("wholeRecordTitle") })).toBeFocused();
  await expect(box.getByText("ZQWHOLE notes.")).toBeVisible();
  const text = await box.innerText();
  expect(text).toContain(t("logAccountCreated"));
  expect(text.indexOf(t("logAccountCreated"))).toBeLessThan(text.indexOf("ZQWHOLE"));
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  // Read from the start: the older visit stands first, and only the newest is open.
  const visits = box.locator("details.visit-row");
  await expect(visits).toHaveCount(2);
  await expect(visits.nth(0)).toContainText("ZQWHOLE earlier notes.");
  await expect(visits.nth(1)).toContainText("ZQWHOLE notes.");
  await expect(box.getByText("ZQWHOLE earlier notes.")).toBeHidden();

  // On paper only the record, with its closed reports opened, not the forms around it.
  await expect(box.locator("details:not([open])")).not.toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(box.locator("details:not([open])")).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(box.getByText("ZQWHOLE notes.")).toBeVisible();
  await expect(box.getByText("ZQWHOLE earlier notes.")).toBeVisible();
  await expect(page.getByLabel(t("fullName"))).toBeHidden();
  await expect(page.getByText(t("consentTitle"))).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  await box.getByRole("button", { name: t("close") }).click();
  await closed();
  await expect(box.getByRole("heading", { name: t("wholeRecordTitle") })).toBeFocused();

  // A browser may keep the page as it is while the patient is elsewhere, and show it
  // again on "back": the record has to be gone before the page is put aside.
  await open(PASSWORD);
  await expect(box.getByText("ZQWHOLE notes.")).toBeVisible();
  const left = await page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    return document.body.innerText;
  });
  expect(left).not.toContain("ZQWHOLE");
  await closed();
  await open(PASSWORD);
  await expect(box.getByText("ZQWHOLE notes.")).toBeVisible();
  await page.reload();
  await closed();

  // Chrome has no Pashto month names of its own and would write "M07".
  await page.context().addCookies([{ name: "hf_lang", value: "ps", url: ORIGIN }]);
  await page.reload();
  const inPashto = page.locator(".whole-record");
  await inPashto.locator("input").fill(PASSWORD);
  await inPashto.locator("button[type=submit]").click();
  await expect(inPashto.getByText("ZQWHOLE notes.")).toBeVisible();
  await expect(inPashto).not.toContainText(/\bM\d\d\b/);
});

test("a doctor opens a patient's past visits one row at a time", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, saying("ZQOLDER"));
  const now = new Date();
  const earlier = new Date(now.getTime() - 24 * 60 * 60_000);
  await db
    .update(appointment)
    .set({ startsAt: earlier })
    .where(eq(appointment.id, visit.id));
  await reviewReport(doctor.id, visit.id, {});
  const prescription = [
    { medicine: "ZQMEDICINE", dose: "1", frequency: "daily", duration: "2 days" },
  ];
  await finishConsultation(
    doctor.id,
    visit.id,
    { notes: "ZQOLDNOTES.", prescription },
    earlier,
  );
  // Without a report, so that only the older row has a complaint to show when closed.
  const { id } = await bookVisit(visit.patientId, doctor.id);
  await db.update(appointment).set({ startsAt: now }).where(eq(appointment.id, id));
  await finishConsultation(doctor.id, id, { notes: "ZQNEWNOTES." }, now);

  await signIn(page, doctor.email, "/dashboard");
  await page.goto(`/patients/${visit.patientId}`);
  await expect(page.locator("details.visit-row")).toHaveCount(2);
  const open = page.locator("details.visit-row[open]");
  await expect(open).toHaveCount(1);
  await expect(open.getByText("ZQNEWNOTES.")).toBeVisible();

  // Closed, a row says what the patient came for and how many medicines, not which.
  const older = page.locator("details.visit-row:not([open])");
  await expect(older).toHaveCount(1);
  const summary = older.locator(":scope > summary");
  await expect(summary.getByText(/ZQOLDER/)).toBeVisible();
  await expect(
    summary.getByText(t("medicineCount").replace("{count}", "1")),
  ).toBeVisible();
  await expect(summary).not.toContainText("ZQMEDICINE");
  await expect(older.getByText("ZQOLDNOTES.")).toBeHidden();

  // The keyboard opens it as well as a press.
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(open).toHaveCount(2);
  await expect(older).toHaveCount(0);
  const opened = page.locator("details.visit-row", { hasText: "ZQOLDNOTES." });
  await expect(opened.getByText("ZQOLDNOTES.")).toBeVisible();
  await expect(opened.getByText("ZQMEDICINE")).toBeVisible();

  // On paper every part is open. The page listens once it is ready, so ask until then.
  await expect(page.locator("details:not([open])")).not.toHaveCount(0);
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(page.locator("details:not([open])")).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
});

test("the call stays shut until the report is reviewed", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, visit.id));
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/appointments");
  await page.goto(`/appointments/${visit.id}/call`);
  await expect(page.getByText(errorText("en", "report_not_reviewed"))).toBeVisible();
  await expect(page.getByRole("button", { name: t("joinCall") })).toHaveCount(0);
});

test("a doctor sees a warning flag, marks a visit missed and cancels another", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const gone = await aVisit(doctor.id, WORDS);
  // A warning sign in the patient's own words raises the flag.
  const next = await aVisit(doctor.id, `${WORDS} I have chest pain.`);
  await db
    .update(appointment)
    .set({ startsAt: new Date(Date.now() - 3 * 60 * 60_000) })
    .where(eq(appointment.id, gone.id));
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/appointments");
  const row = (name: string) => page.getByRole("row").filter({ hasText: name });
  await expect(row(next.name)).toContainText("Warning flag");
  await expect(row(gone.name)).not.toContainText("Warning flag");

  await row(next.name).getByRole("link", { name: "Open" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Warning flag" })).toBeVisible();
  await confirm(
    page,
    page.getByRole("main"),
    "Cancel visit",
    "Cancel this visit? Its time is taken out of your availability.",
  );

  await page.goto(`/appointments/${gone.id}`);
  await confirm(
    page,
    page.getByRole("main"),
    "Mark missed",
    "Mark this visit as missed? Notes and a prescription cannot be written afterwards.",
  );

  await page.goto("/appointments");
  await expect(row(next.name)).toContainText(/cancelled/i);
  await expect(row(gone.name)).toContainText(/missed/i);
});

test("an unpaid visit shows the doctor none of what the patient wrote", async ({
  page,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS, { paid: false });
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/appointments");
  const row = page.getByRole("row").filter({ hasText: visit.name });
  await expect(row).toContainText("Awaiting payment");

  const sent = await (await page.request.get(`/appointments/${visit.id}`)).text();
  expect(sent).toContain("Awaiting payment");
  expect(sent).not.toContain("ZQSYMPTOM");
});

test("an administrator manages visits and accounts without clinical content", async ({
  page,
  browser,
}) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, (await anAdmin()).email, "/admin");
  await expect(
    page.getByRole("link", { name: /^\d+\s*Confirmed visits$/ }),
  ).toBeVisible();

  for (const path of ["/admin", "/admin/doctors", "/admin/patients"]) {
    const sent = await (await page.request.get(path)).text();
    expect(sent, path).not.toContain("ZQSYMPTOM");
    if (path === "/admin") expect(sent, "the overview").not.toContain(visit.name);
  }
  const listed = await (await page.request.get("/admin/appointments")).text();
  expect(listed).toContain(visit.name);
  expect(listed).not.toContain("ZQSYMPTOM");
  for (const path of [`/appointments/${visit.id}`, `/patients/${visit.patientId}`]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin$/);
  }

  await page.goto("/admin/appointments");
  const booking = page.getByRole("row").filter({ hasText: visit.name });
  await confirm(page, booking, "Cancel", "Cancel this visit?");
  await expect(booking).toContainText("cancelled");

  await page.goto("/admin/patients");
  const account = page.getByRole("row").filter({ hasText: visit.name });
  await confirm(page, account, "Deactivate", `Deactivate ${visit.name}?`);
  await expect(account).toContainText("Deactivated");

  const patient = await (await browser.newContext()).newPage();
  await signIn(patient, visit.email);
  await expect(
    patient.getByRole("alert").filter({ hasText: errorText("en", "account_disabled") }),
  ).toBeVisible();
  await expect(patient).toHaveURL(/\/signin$/);

  await confirm(page, account, "Reactivate", `Reactivate ${visit.name}?`);
  await expect(account).toContainText("Active");
  await signIn(patient, visit.email);
  await expect(patient).not.toHaveURL(/\/signin$/);
});

test("staff pages turn other people away", async ({ page, browser }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/signin\?next=%2Fadmin$/);
  await signIn(page, visit.email);
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  for (const path of ["/admin", "/admin/doctors", "/availability"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  }

  const other = await aDoctor();
  const theirs = await (await browser.newContext()).newPage();
  await signIn(theirs, other.email, "/dashboard");
  await theirs.goto("/admin");
  await expect(theirs).toHaveURL(/\/dashboard$/);
  const opened = await theirs.goto(`/appointments/${visit.id}`);
  expect(opened!.status()).toBe(404);
});
