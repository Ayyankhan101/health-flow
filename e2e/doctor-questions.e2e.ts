/** A doctor makes their own list of questions, and a patient of theirs answers it. */
import "./env";
import { expect, test, type Page } from "@playwright/test";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { errorText } from "@/i18n/app";
import { appointmentReport } from "@/lib/server/review";
import { aDoctor, aVisit, book, registerAndVerify, signIn, t } from "./fixtures";

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

// Complete enough that the interview asks nothing more.
const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

const card = (page: Page, number: number) =>
  page.getByRole("region", { name: `Question ${number}`, exact: true });

async function save(page: Page) {
  await page.getByRole("button", { name: "Save my questions" }).click();
  await expect(page.getByText("Questions saved.")).toBeVisible();
}

test("a patient is asked the questions their doctor wrote", async ({ page, browser }) => {
  const doctor = await aDoctor();
  const other = await aDoctor();
  await signIn(page, doctor.email, "/dashboard");
  await page.getByRole("link", { name: "My questions" }).click();
  await expect(card(page, 5)).toBeVisible();
  // The doctor's menu is the longest one: it has to fit beside the other buttons.
  const size = page.viewportSize()!;
  for (const width of [891, 960, 1030, 1031, 1100, 1240, 1241, 1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ ...size, width });
    const over = await page.evaluate(() => {
      const right = (css: string) =>
        document.querySelector(css)!.getBoundingClientRect().right;
      return Math.round(right(".top .user") - right(".top"));
    });
    expect.soft(over, `${width} wide`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize(size);
  // The list is full, so nothing can be added before one is removed.
  await expect(page.getByRole("region", { name: "Add a question" })).toHaveCount(0);

  // Two of the five stay; one is added from the ready ones and one is written.
  for (let count = 0; count < 3; count += 1) {
    await card(page, 1).getByRole("button", { name: "Remove" }).click();
    await expect(
      page.getByRole("button", { name: "Write my own question" }),
    ).toBeFocused();
  }
  await expect(card(page, 3)).toHaveCount(0);
  await page.getByLabel("Ready questions").selectOption("allergies");
  await page.getByRole("button", { name: "Add this question" }).click();
  await page.getByRole("button", { name: "Write my own question" }).click();
  const own = card(page, 4);
  const english = own.getByLabel("English", { exact: true });
  await expect(english).toBeFocused();
  // A question is one line, whatever is pressed or pasted.
  await english.fill("Do you smoke,\nand how much?");
  await expect(english).toHaveValue("Do you smoke, and how much?");

  // Without the other languages it is not saved, and the page says what is missing.
  await own.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save my questions" }).click();
  await expect(
    page.getByRole("alert").filter({
      hasText: `Question 4, Urdu: ${errorText("en", "question_language_missing")}`,
    }),
  ).toBeVisible();
  await expect(own.getByLabel("Urdu", { exact: true })).toBeFocused();

  await own.getByRole("button", { name: "Translate from English" }).click();
  await expect(own.getByText("Translated by computer. Please check.")).toHaveCount(3);
  await expect(english).toHaveValue("Do you smoke, and how much?");
  // The translation has to be checked again before it can be saved.
  const checked = own.getByRole("checkbox");
  await expect(checked).not.toBeChecked();
  let sent = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/doctor/questions")) sent += 1;
  });
  await page.getByRole("button", { name: "Save my questions" }).click();
  await expect(checked).toBeFocused();
  expect(sent).toBe(0);
  await expect(own.getByLabel("Pashto")).toHaveAccessibleDescription(
    "Translated by computer. Please check.",
  );
  // Other words in English: the translations belong to the words before.
  const outdated = own.getByText("Made from your earlier words. Translate again.");
  await english.fill("Do you smoke?");
  await expect(outdated).toHaveCount(3);
  await english.fill("Do you smoke, and how much?");
  await own.getByRole("button", { name: "Translate from English" }).click();
  await expect(outdated).toHaveCount(0);
  await checked.check();
  // Correcting a translation does not make it the text to translate from.
  for (const language of ["Roman Urdu", "Urdu", "Pashto"]) {
    const box = own.getByLabel(language, { exact: true });
    const text = await box.inputValue();
    await box.fill(`${text} `);
    await box.fill(text);
  }
  await expect(own.getByRole("button", { name: "Translate from English" })).toBeVisible();
  await expect(own.getByText("Translated by computer. Please check.")).toHaveCount(0);
  // A language that was corrected by hand belongs to the words before as well.
  await english.fill("Do you smoke, and how much? ");
  await expect(outdated).toHaveCount(3);
  await checked.check();
  await save(page);
  await page.reload();
  await expect(card(page, 4).getByLabel("English", { exact: true })).toHaveValue(
    "Do you smoke, and how much?",
  );
  await expect(card(page, 5)).toHaveCount(0);
  // Other words in one language bring the other three into view.
  for (const number of [1, 4]) {
    const urdu = card(page, number).getByLabel("Urdu", { exact: true });
    await expect(urdu).toBeHidden();
    await card(page, number).getByLabel("English", { exact: true }).fill("Other words?");
    await expect(urdu).toBeVisible();
  }
  await page.reload();

  const patient = await (await browser.newContext()).newPage();
  await registerAndVerify(patient);
  const id = await book(patient, doctor.name);
  await patient.getByRole("checkbox", { name: t("consentLabel") }).check();
  await patient.getByRole("textbox", { name: t("ownWords") }).fill("My knee hurts.");
  await patient.getByRole("button", { name: t("continue") }).click();
  const question = patient.locator('label[for="follow-up-answer"]');
  const asked: string[] = [];
  for (let number = 1; number <= 4; number += 1) {
    await expect(
      patient.getByText(
        t("questionCount").replace("{n}", `${number}`).replace("{total}", "4"),
      ),
    ).toBeVisible();
    asked.push(await question.innerText());
    await patient.locator("#follow-up-answer").fill(`Reply number ${number}`);
    await patient.getByRole("button", { name: t("send"), exact: true }).click();
    if (number < 4) await expect(question).not.toHaveText(asked.at(-1)!);
  }
  expect(asked[3]).toBe("Do you smoke, and how much?");
  await patient
    .getByRole("link", { name: t("checkAndSendTo").replace("{doctor}", doctor.name) })
    .click();
  await expect(patient.getByText("Do you smoke, and how much?")).toBeVisible();
  await patient
    .getByRole("button", { name: t("sendTo").replace("{doctor}", doctor.name) })
    .click();
  await expect(patient).toHaveURL(new RegExp(`/appointments/${id}$`));
  await patient.getByRole("button", { name: t("payNow") }).click();
  await expect(patient.getByText(t("paidDone"))).toBeVisible();

  // Back to the standard list: the report keeps the question that was answered.
  await page.getByRole("button", { name: "Use the standard questions" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Use the standard questions" })
    .click();
  await expect(card(page, 5)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Use the standard questions" }),
  ).toHaveCount(0);
  await page.goto(`/appointments/${id}`);
  const answers = page.locator("dl").filter({ hasText: "Do you smoke, and how much?" });
  await expect(answers.first()).toContainText("Reply number 4");
  expect((await appointmentReport(doctor.id, id)).content.items).toContainEqual(
    expect.objectContaining({ slot: "own_1", quote: "Reply number 4" }),
  );

  // Another doctor still has the standard list, without a way back to it.
  await page.context().clearCookies();
  await signIn(page, other.email, "/dashboard");
  await page.goto("/questions");
  await expect(card(page, 5)).toBeVisible();
  await expect(page.getByText("Ready question", { exact: true })).toHaveCount(5);
  await expect(page.getByText("Use the standard questions")).toHaveCount(0);
});

test("a question that names an illness is refused, and only doctors get the page", async ({
  page,
}) => {
  const doctor = await aDoctor();
  await signIn(page, doctor.email, "/dashboard");
  await page.goto("/questions");
  const first = card(page, 1);
  await expect(first.getByText("Ready question")).toBeVisible();
  await first.getByLabel("English", { exact: true }).fill("Do you have diabetes?");
  await expect(first.getByText("Your own words")).toBeVisible();
  const refusal = errorText("en", "question_names_illness");
  await first.getByRole("button", { name: "Translate from English" }).click();
  await expect(first.getByRole("alert")).toHaveText(refusal);
  await first.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save my questions" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: `Question 1, English: ${refusal}` }),
  ).toBeVisible();

  // The server refuses it as well, whatever the page checked.
  const sent = await page.request.post("/api/doctor/questions", {
    data: { questions: [{ key: "own_1" }] },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(sent.status()).toBe(400);
  expect(await sent.json()).toEqual({ error: "unknown_question" });

  const visit = await aVisit(doctor.id, WORDS);
  await page.context().clearCookies();
  await signIn(page, visit.email);
  await expect(page).not.toHaveURL(/signin/);
  await page.goto("/questions");
  await expect(page).not.toHaveURL(/questions/);
  const refused = await page.request.delete("/api/doctor/questions", {
    headers: { origin: new URL(page.url()).origin },
  });
  expect(refused.status()).toBe(403);
});
