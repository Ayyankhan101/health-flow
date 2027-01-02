/**
 * The doctor and administrator's side is done through server functions: their
 * screens have their own suite. Each test makes its own people.
 */
import "./env";
import { expect, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userAccount } from "@/db/schema";
import { translator } from "@/i18n/app";
import { contactIndex } from "@/lib/crypto";
import { createAdmin, registerDoctor, registerPatient } from "@/lib/server/accounts";
import { decideDoctor } from "@/lib/server/admin";
import { bookAppointment } from "@/lib/server/appointments";
import { grantConsent } from "@/lib/server/consent";
import { addDoctorDocument, addSlots, freeSlots } from "@/lib/server/doctors";
import { startIntake } from "@/lib/server/intake";
import { payForVisit } from "@/lib/server/payment";
import { saveReport } from "@/lib/server/reports";

export const t = translator("en");
export const PASSWORD = "e2e-only-password";

const unique = () => randomUUID().slice(0, 8);

export async function anAdmin() {
  const email = `admin-${unique()}@example.test`;
  const { userId: id } = await createAdmin({
    fullName: "Browser Admin",
    email,
    password: PASSWORD,
  });
  return { id, email };
}

/** An approved doctor with three open times tomorrow, from 10:00 in Pakistan. */
export async function aDoctor() {
  const tag = unique();
  const name = `Dr. Browser ${tag}`;
  const email = `doctor-${tag}@example.test`;
  const { id: adminId } = await anAdmin();
  const { userId: id } = await registerDoctor({
    fullName: name,
    email,
    password: PASSWORD,
    specialty: "General Physician",
    city: "Peshawar",
    qualifications: "MBBS",
    registrationNumber: `E2E-${tag}`,
    languages: "English",
    yearsExperience: 5,
    gender: "female",
    locale: "en",
  });
  await addDoctorDocument(id, {
    filename: "licence.pdf",
    contentType: "application/pdf",
    data: Buffer.from("%PDF-1.4 licence").toString("base64"),
  });
  await decideDoctor(adminId, id, "approved");
  const startsAt = new Date();
  startsAt.setUTCDate(startsAt.getUTCDate() + 1);
  startsAt.setUTCHours(5, 0, 0, 0);
  await addSlots(id, { startsAt, durationMinutes: 20, count: 3 });
  return { id, name, email };
}

/** A verified patient with a submitted report, booked with this doctor. */
export async function aVisit(doctorId: string, words: string, { paid = true } = {}) {
  const tag = unique();
  const name = `Patient ${tag}`;
  const email = `visit-${tag}@example.test`;
  const { userId: patientId } = await registerPatient({
    fullName: name,
    email,
    password: PASSWORD,
    locale: "en",
  });
  await db
    .update(userAccount)
    .set({ verifiedAt: new Date() })
    .where(eq(userAccount.id, patientId));
  await grantConsent(patientId, { locale: "en" });
  const { id } = await bookVisit(patientId, doctorId, words, { paid });
  return { id, patientId, name, email };
}

/**
 * Books the doctor's first free time for a patient who has agreed to the consent. With
 * `words` the saved report goes with the visit; without them the visit has no answers.
 */
export async function bookVisit(
  patientId: string,
  doctorId: string,
  words?: string,
  { paid = true } = {},
) {
  let submissionId: string | undefined;
  if (words) {
    ({ submissionId } = await startIntake(patientId, {
      description: words,
      locale: "en",
    }));
    await saveReport(patientId, submissionId, {});
  }
  const [slot] = await freeSlots(doctorId);
  const { id } = await bookAppointment(patientId, { slotId: slot!.id, submissionId });
  if (paid) await payForVisit(patientId, id);
  return { id };
}

/** Signs in through the form. With `home`, waits for the page that role lands on. */
export async function signIn(page: Page, email: string, home?: string) {
  await page.goto("/signin");
  await page.getByLabel(t("emailOrMobile")).fill(email);
  await page.getByLabel(t("password"), { exact: true }).fill(PASSWORD);
  await page
    .locator("form")
    .getByRole("button", { name: t("signIn") })
    .click();
  if (home) await expect(page).toHaveURL(new RegExp(`${home}$`));
}

/** Registers through the form and stops at the code screen. */
export async function register(page: Page, name = "Browser Patient") {
  const email = `patient-${unique()}@example.test`;
  await page.goto("/register");
  await page.getByLabel(t("fullName")).fill(name);
  await page.getByLabel(t("email")).fill(email);
  await page.getByLabel(t("password"), { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: t("register") }).click();
  await expect(page).toHaveURL(/\/verify$/);
  return email;
}

export async function registerAndVerify(page: Page, name?: string) {
  const email = await register(page, name);
  await page.getByRole("button", { name: t("sendCode") }).click();
  const code = await page.getByRole("status").locator("strong").innerText();
  await page.getByLabel(t("codeLabel")).fill(code);
  await page.getByRole("button", { name: t("confirm"), exact: true }).click();
  await expect(page).toHaveURL(/\/doctors$/);
  const [account] = await db
    .select({ id: userAccount.id })
    .from(userAccount)
    .where(eq(userAccount.emailIndex, contactIndex(email)));
  return account!.id;
}

/** Opens the time picker from the doctor's card and chooses the first free time. */
export async function chooseTime(page: Page, doctorName: string) {
  await page.goto(`/doctors?q=${encodeURIComponent(doctorName)}`);
  await page
    .getByRole("article")
    .filter({ hasText: doctorName })
    .getByRole("button", { name: t("bookVisit") })
    .click();
  const picker = page.getByRole("dialog", { name: t("chooseTime") });
  await picker
    .getByRole("button", { name: /^\d{1,2}:\d{2}/ })
    .first()
    .click();
  return picker;
}

/** Books, and returns the new appointment's id from the intake address. */
export async function book(page: Page, doctorName: string) {
  const picker = await chooseTime(page, doctorName);
  await picker.getByRole("button", { name: t("confirmBooking") }).click();
  await expect(page).toHaveURL(/\/intake\?appointment=/);
  return new URL(page.url()).searchParams.get("appointment")!;
}

/** What the call says about itself: the page has other status lines, such as the files box. */
export const callStatus = (page: Page) =>
  page.locator(".call-screen").getByRole("status");

/** The button under the finished summary. With a visit it names the doctor. */
export const approveButton = (page: Page, doctorName?: string) =>
  page.getByRole("button", {
    name: doctorName
      ? t("approveAndSend").replace("{doctor}", doctorName)
      : t("approveAndSave"),
    exact: true,
  });

/** Skips every follow-up question until the summary can be approved. */
export async function finishQuestions(page: Page, doctorName?: string) {
  const review = approveButton(page, doctorName);
  const skip = page.getByRole("button", { name: t("skip"), exact: true });
  for (let question = 0; question < 20; question += 1) {
    await expect(review.or(skip)).toBeVisible();
    if (await review.isVisible()) return review;
    const answered = page.waitForResponse((r) => /\/api\/intake\//.test(r.url()));
    await skip.click();
    await answered;
    await expect(page.getByRole("button", { name: t("working") })).toHaveCount(0);
  }
  throw new Error("The questions did not end.");
}

/** Opens the health records page, which asks a signed-in patient for the password again. */
export async function openRecords(page: Page) {
  await page.goto("/records");
  await page.getByLabel(t("password")).fill(PASSWORD);
  await page.getByRole("button", { name: t("recordsOpen") }).click();
  await expect(page.getByText(t("logAccountCreated"))).toBeVisible();
}

/**
 * Opens the past visit that holds this text, by pressing its row, if it is closed. Only
 * the newest visit starts open, and two visits at the same time have no fixed newest.
 */
export async function openVisit(scope: Page | Locator, text: string) {
  const row = scope.locator("details.visit-row", { hasText: text });
  if ((await row.getAttribute("open")) === null) {
    await row.locator(":scope > summary").click();
  }
  await expect(row).toHaveAttribute("open", "");
  return row;
}

/** Types the password on the page of a saved summary, which asks each time it opens. */
export async function openSummary(page: Page) {
  await page.getByLabel(t("password")).fill(PASSWORD);
  await page.getByRole("button", { name: t("reportOpen") }).click();
  await expect(page.getByRole("heading", { name: t("summaryTitle") })).toBeFocused();
  await expect(page.locator(".summary")).toBeVisible();
}
