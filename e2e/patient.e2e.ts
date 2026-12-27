import { ORIGIN } from "./env";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, rateLimit, symptomSubmission, userAccount } from "@/db/schema";
import { errorText, translator } from "@/i18n/app";
import { contactIndex } from "@/lib/crypto";
import { finishConsultation } from "@/lib/server/consultation";
import { appointmentReport, reviewReport } from "@/lib/server/review";
import { EMERGENCY_COPY } from "@/packages/clinical-protocol";
import {
  aDoctor,
  book,
  chooseTime,
  finishQuestions,
  register,
  registerAndVerify,
  t,
} from "./fixtures";

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

const SYMPTOMS =
  "Headache for three days, worse in the evening, no fever. I take no regular medicine.";

test("a patient goes from a new account to a finished visit", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);

  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await page.getByRole("textbox", { name: t("ownWords") }).fill(SYMPTOMS);
  await page.getByRole("button", { name: t("continue") }).click();
  await (await finishQuestions(page)).click();

  // Check the draft, correct a line, send it, then pay.
  await expect(page).toHaveURL(/\/report\//);
  const line = page.locator("form").getByRole("textbox").first();
  await line.fill("Headache for four days");
  await page.getByRole("button", { name: t("submitReport") }).click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}$`));
  await page.getByRole("button", { name: t("payNow") }).click();
  await expect(page.getByText(t("paidDone"))).toBeVisible();

  const report = await appointmentReport(doctor.id, id);
  expect(JSON.stringify(report.content)).toContain("Headache for four days");
  await reviewReport(
    doctor.id,
    id,
    { duration: "about a week" },
    { duration: "PRIVATE-REASON" },
    report.version,
  );

  // The call opens ten minutes before the booked time, so bring the time to now.
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, id));
  await page.goto(`/appointments/${id}/call`);
  await page.getByRole("button", { name: t("joinCall") }).click();
  await page.getByRole("button", { name: t("leaveCall") }).click();
  await expect(page).not.toHaveURL(/\/call$/);

  await finishConsultation(doctor.id, id, {
    notes: "Rest and drink water.",
    prescription: [
      { medicine: "Sample tablet", dose: "1", frequency: "daily", duration: "2 days" },
    ],
  });
  await page.goto("/records");
  await expect(page.getByText("Rest and drink water.")).toBeVisible();
  await expect(page.getByText("Sample tablet")).toBeVisible();

  // The report page carries the content to the browser, so read all it was sent.
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
  const sent = await (await page.request.get(`/report/${visit!.submissionId}`)).text();
  expect(sent).toContain("about a week");
  expect(sent).not.toContain("PRIVATE-REASON");
});

test("emergency words show the warning and numbers to call", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("checkbox", { name: t("consentLabel") }).check();
  await page
    .getByRole("textbox", { name: t("ownWords") })
    .fill("I have severe chest pain since this morning.");
  await page.getByRole("button", { name: t("continue") }).click();

  const warning = page.getByRole("alert").filter({ hasText: EMERGENCY_COPY.en.title });
  await expect(warning).toBeVisible();
  await expect(warning.locator('a[href^="tel:"]').first()).toBeVisible();
});

test("a patient moves a visit and then cancels it", async ({ page }) => {
  const doctor = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, doctor.name);
  const freeTimes = async () =>
    (await (await page.request.get(`/api/doctors/${doctor.id}/slots`)).json()).slots
      .length as number;
  const startsAt = async () =>
    (await db.select().from(appointment).where(eq(appointment.id, id)))[0]!.startsAt;
  const before = await startsAt();
  expect(await freeTimes()).toBe(2);

  await page.goto("/appointments");
  await page.getByRole("button", { name: t("reschedule") }).click();
  const picker = page.getByRole("dialog", { name: t("chooseTime") });
  await picker
    .getByRole("button", { name: /^\d{1,2}:\d{2}/ })
    .first()
    .click();
  await picker.getByRole("button", { name: t("confirmNewTime") }).click();
  await expect(picker.getByRole("status")).toHaveText(t("booked"));
  await picker.getByRole("button", { name: t("close") }).click();
  expect(await startsAt()).not.toEqual(before);
  expect(await freeTimes()).toBe(2);

  await page.getByRole("button", { name: t("cancel") }).click();
  await page
    .getByRole("dialog", { name: t("cancelAsk") })
    .getByRole("button", { name: t("cancel") })
    .click();
  await expect.poll(freeTimes).toBe(3);
});

test("a visitor is asked to sign in before booking", async ({ page }) => {
  const doctor = await aDoctor();
  const picker = await chooseTime(page, doctor.name);
  await expect(picker.getByRole("link", { name: t("signInToBook") })).toBeVisible();
  await expect(picker.getByRole("button", { name: t("confirmBooking") })).toHaveCount(0);
});

test("an unverified patient cannot book", async ({ page }) => {
  const doctor = await aDoctor();
  const email = await register(page);
  const picker = await chooseTime(page, doctor.name);
  const refused = page.waitForResponse((r) => r.url().endsWith("/api/appointments"));
  await picker.getByRole("button", { name: t("confirmBooking") }).click();
  expect((await refused).status()).toBe(403);
  await expect(picker.getByRole("alert")).toHaveText(
    errorText("en", "verification_required"),
  );
  const held = await db
    .select({ id: appointment.id })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.patientId))
    .where(eq(userAccount.emailIndex, contactIndex(email)));
  expect(held).toEqual([]);
});

test("intake does not start without consent", async ({ page }) => {
  const patientId = await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("textbox", { name: t("ownWords") }).fill(SYMPTOMS);
  await page.getByRole("button", { name: t("continue") }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: errorText("en", "consent_required") }),
  ).toBeVisible();
  const direct = await page.request.post("/api/intake", {
    headers: { origin: ORIGIN },
    data: { description: SYMPTOMS, locale: "en" },
  });
  expect(await direct.json()).toEqual({ error: "consent_required" });
  expect(
    await db.$count(symptomSubmission, eq(symptomSubmission.patientId, patientId)),
  ).toBe(0);
});

test("the intake can be read in Urdu, right to left", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("textbox", { name: translator("ur")("ownWords") }),
  ).toBeVisible();
});
