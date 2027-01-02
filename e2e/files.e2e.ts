/** Papers from earlier doctor visits: the patient adds them, the booked doctor opens them. */
import "./env";
import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, auditEvent, patientFile, rateLimit } from "@/db/schema";
import { errorText, translator } from "@/i18n/app";
import {
  PASSWORD,
  aDoctor,
  aVisit,
  book,
  callStatus,
  finishQuestions,
  openRecords,
  registerAndVerify,
  signIn,
  t,
} from "./fixtures";

test.beforeEach(async () => {
  await db.delete(rateLimit);
});

const PDF = {
  name: "Blood report.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4 ZQBLOOD"),
};
/** Answers every question by itself, for a visit that is made without the screens. */
const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

/** What a phone writes into a photo, such as the place it was taken at. */
const PLACE = "ZQ-34.0151N-71.5249E";

/** A photo of 3000 by 1500, as a phone saves it, with the place inside. */
async function photo(page: Page, name = "nuskha.JPEG") {
  const plain = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 3000;
    canvas.height = 1500;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "teal";
    context.fillRect(0, 0, 1500, 1500);
    return canvas.toDataURL("image/jpeg").split(",")[1]!;
  });
  const bytes = Buffer.from(plain, "base64");
  const note = Buffer.from(`Exif\0\0${PLACE}`, "latin1");
  const head = Buffer.from([0xff, 0xe1, 0, note.length + 2]);
  const buffer = Buffer.concat([bytes.subarray(0, 2), head, note, bytes.subarray(2)]);
  expect(buffer.includes(PLACE)).toBe(true);
  return { name, mimeType: "image/jpeg", buffer };
}

const add = (
  page: Page,
  files: Parameters<ReturnType<Page["getByLabel"]>["setInputFiles"]>[0],
) => page.getByLabel(t("filesAdd")).setInputFiles(files);
const saved = (page: Page, n: number) =>
  expect(page.getByText(t("filesSaved").replace("{n}", String(n)))).toBeVisible();
/** A file's name inside a sentence, kept apart from a language that runs the other way. */
const named = (name: string) => `\u2068${name}\u2069`;
const agree = (page: Page) =>
  page.getByRole("checkbox", { name: t("consentLabel") }).check();
const openings = async () =>
  (await db.select().from(auditEvent).where(eq(auditEvent.action, "file.viewed"))).length;

async function another(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    permissions: ["camera", "microphone"],
  });
  return context.newPage();
}

test("a patient adds files after the summary, and the doctor opens them until the visit ends", async ({
  page,
  browser,
}) => {
  const person = await aDoctor();
  await registerAndVerify(page);
  const id = await book(page, person.name);
  await page.getByLabel(t("ownWords")).fill(WORDS);
  await agree(page);
  await page.getByRole("button", { name: t("continue"), exact: true }).click();
  const approve = await finishQuestions(page, person.name);

  await add(page, [await photo(page), PDF]);
  await saved(page, 2);
  const box = page.locator("#files");
  await expect(box.getByText("nuskha.jpg")).toBeVisible();
  await expect(box.getByText("Blood report.pdf")).toBeVisible();
  await approve.click();
  await expect(page).toHaveURL(new RegExp(`/appointments/${id}\\?sent=1$`));

  // Nothing of the patient reaches the doctor before the fee is paid.
  const doctor = await another(browser);
  await signIn(doctor, person.email, "/dashboard");
  await doctor.goto(`/appointments/${id}`);
  await expect(doctor.getByRole("heading", { name: "Awaiting payment" })).toBeVisible();
  await expect(doctor.getByText("nuskha.jpg")).toHaveCount(0);

  await page.getByRole("button", { name: t("payNow") }).click();
  await expect(page.getByRole("heading", { name: t("processDone") })).toBeVisible();
  await page.getByText(t("howKeptTitle")).click();
  await expect(page.getByText(t("howKeptLink"))).toBeVisible();

  const before = await openings();
  await doctor.goto(`/appointments/${id}`);
  const scan = doctor.getByRole("link", { name: "nuskha.jpg" });
  const paper = doctor.getByRole("link", { name: "Blood report.pdf" });
  await scan.hover();
  await paper.hover();
  await doctor.waitForLoadState("networkidle");
  // Showing the list, or pointing at a link, is not opening a file.
  expect(await openings()).toBe(before);

  const tab = doctor.waitForEvent("popup");
  await scan.click();
  const picture = (await tab).locator("img");
  await expect(picture).toBeVisible();
  // Made smaller, and without what the phone had written into it.
  expect(
    await picture.evaluate((image: HTMLImageElement) => [
      image.naturalWidth,
      image.naturalHeight,
    ]),
  ).toEqual([2000, 1000]);
  const sent = await doctor.request.get((await scan.getAttribute("href"))!);
  expect((await sent.body()).includes(PLACE)).toBe(false);
  // No other website can put it on its own page.
  expect(sent.headers()["cross-origin-resource-policy"]).toBe("same-origin");
  const pdf = (await paper.getAttribute("href"))!;
  expect((await (await doctor.request.get(pdf)).body()).toString()).toContain("ZQBLOOD");
  expect(await openings()).toBe(before + 3);

  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, id));
  await doctor.reload();
  await doctor.getByRole("button", { name: "Mark as reviewed" }).click();
  await expect(doctor.getByText("Reviewed by doctor", { exact: true })).toBeVisible();
  await expect(doctor.getByText(/Copy what you need into your notes/)).toBeVisible();
  await doctor.getByLabel("Consultation notes").fill("Rest and fluids.");
  await doctor.getByRole("button", { name: "Complete the consultation" }).click();
  await expect(doctor.getByText("Consultation completed.")).toBeVisible();
  await doctor.reload();
  await expect(
    doctor.getByText(
      "Shown only while this appointment is open and the patient allows it.",
    ),
  ).toBeVisible();
  await expect(paper).toHaveCount(0);
  expect((await doctor.request.get(pdf)).status()).toBe(404);
});

test("a patient opens and removes files in the health records, with the password", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  await add(page, [await photo(page), PDF]);
  await saved(page, 2);

  // The page is loaded again: the number is known, the names wait for the password.
  await openRecords(page);
  const box = page.locator("#files");
  const open = (name: string) =>
    box.getByRole("button", { name: `${t("openAnswers")}: ${name}` });
  await open("nuskha.jpg").click();
  const shown = page.getByRole("dialog");
  await expect(shown.getByRole("img")).toBeVisible();
  await shown.getByRole("button", { name: t("close") }).click();

  const download = page.waitForEvent("download");
  await open("Blood report.pdf").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Blood report.pdf");
  expect(await readFile(await file.path(), "utf8")).toContain("ZQBLOOD");

  await box.getByRole("button", { name: `${t("removeFile")}: nuskha.jpg` }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("removeFile"), exact: true })
    .click();
  await expect(box.getByText("nuskha.jpg")).toHaveCount(0);
  await saved(page, 1);

  await page
    .getByRole("button", { name: t("close"), exact: true })
    .first()
    .click();
  await expect(box.getByText("Blood report.pdf")).toHaveCount(0);
  await saved(page, 1);
  await openRecords(page);
  await expect(box.getByText("nuskha.jpg")).toHaveCount(0);
  await expect(box.getByText("Blood report.pdf")).toBeVisible();
});

test("a file that cannot be read or is too large is named, and the others are saved", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  await add(page, [
    { name: "IMG_1.HEIC", mimeType: "image/heic", buffer: Buffer.from("not a picture") },
    { ...PDF, name: "scan.pdf", buffer: Buffer.alloc(3 * 1024 * 1024 + 1, "%PDF-") },
    PDF,
  ]);
  await saved(page, 1);
  const problems = page.locator("#files").getByRole("alert");
  await expect(problems).toContainText(
    `${named("IMG_1.HEIC")}: ${errorText("en", "invalid_document")}`,
  );
  await expect(problems).toContainText(
    `${named("scan.pdf")}: ${errorText("en", "document_too_large")}`,
  );
});

test("a file that comes after the record was closed is not shown", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  await add(page, await photo(page));
  await saved(page, 1);
  await openRecords(page);
  let goOn = () => {};
  const held = new Promise<void>((done) => (goOn = done));
  await page.route("**/api/files/*/open", async (route) => {
    await held;
    await route.continue();
  });
  const answer = page.waitForResponse("**/api/files/*/open");
  const box = page.locator("#files");
  await box.getByRole("button", { name: `${t("openAnswers")}: nuskha.jpg` }).click();
  await page
    .getByRole("button", { name: t("close"), exact: true })
    .first()
    .click();
  await expect(page.getByLabel(t("password"))).toBeVisible();
  goOn();
  expect((await answer).status()).toBe(200);
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the health records page names a file only in the opened record, and counts it once", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  await add(page, [await photo(page), PDF]);
  await saved(page, 2);
  const box = page.locator("#files");
  await expect(box.getByText("nuskha.jpg")).toHaveCount(0);

  // The page is asked for again in another language, and the server counts them as well.
  await page.getByRole("button", { name: t("language") }).click();
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    box.getByText(translator("ur")("filesSaved").replace("{n}", "2")),
  ).toBeVisible();
});

test("Back to the health records still counts what was added and removed there", async ({
  page,
}) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  await add(page, [await photo(page), PDF]);
  await saved(page, 2);
  const leaveAndComeBack = async () => {
    await page
      .getByRole("link", { name: t("navAppointments") })
      .first()
      .click();
    await expect(page).toHaveURL(/\/appointments$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/records/);
  };
  await leaveAndComeBack();
  await saved(page, 2);
  // The permission was given with the first file, and is not asked for again.
  await expect(page.getByRole("checkbox", { name: t("consentLabel") })).toHaveCount(0);

  await page.getByLabel(t("password")).fill(PASSWORD);
  await page.getByRole("button", { name: t("recordsOpen") }).click();
  const box = page.locator("#files");
  await box.getByRole("button", { name: `${t("removeFile")}: nuskha.jpg` }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("removeFile"), exact: true })
    .click();
  await saved(page, 1);
  await leaveAndComeBack();
  await saved(page, 1);
});

test("the keyboard stays on the button while a file is on its way", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/records#files");
  await agree(page);
  let goOn = () => {};
  const held = new Promise<void>((done) => (goOn = done));
  await page.route("**/api/files", async (route) => {
    await held;
    await route.continue();
  });
  const button = page.getByLabel(t("filesAdd"));
  await button.focus();
  await add(page, PDF);
  await expect(button).toHaveAttribute("aria-disabled", "true");
  await expect(button).toBeFocused();
  goOn();
  await saved(page, 1);
  await expect(button).toBeFocused();
  await expect(button).not.toHaveAttribute("aria-disabled");
});

test("the summary waits for a file that is still on its way", async ({ page }) => {
  await registerAndVerify(page);
  await page.goto("/intake");
  await page.getByLabel(t("ownWords")).fill(WORDS);
  await agree(page);
  await page.getByRole("button", { name: t("continue"), exact: true }).click();
  const approve = await finishQuestions(page);
  let goOn = () => {};
  const held = new Promise<void>((done) => (goOn = done));
  await page.route("**/api/files", async (route) => {
    await held;
    await route.continue();
  });
  await add(page, PDF);
  await expect(
    page.getByText(t("filesAdding").replace("{name}", named("Blood report.pdf"))),
  ).toBeVisible();
  await expect(approve).toBeDisabled();
  goOn();
  await saved(page, 1);
  await expect(approve).toBeEnabled();
});

test("a patient adds a file during the call, and the doctor opens it beside the call", async ({
  page: patient,
  browser,
}) => {
  const person = await aDoctor();
  const visit = await aVisit(person.id, WORDS);
  await db
    .update(appointment)
    .set({ startsAt: new Date(), reviewedAt: new Date() })
    .where(eq(appointment.id, visit.id));
  await signIn(patient, visit.email, "3100/");
  const doctor = await another(browser);
  await signIn(doctor, person.email, "/dashboard");
  for (const side of [patient, doctor]) {
    await side.goto(`/appointments/${visit.id}/call`);
    await side.getByRole("button", { name: t("joinCall") }).click();
  }
  const connected = async () => {
    for (const side of [patient, doctor]) {
      await expect(callStatus(side)).toContainText(t("connected"));
    }
  };
  await connected();

  await add(patient, await photo(patient));
  await saved(patient, 1);
  const tab = doctor.waitForEvent("popup");
  await doctor.getByRole("link", { name: "Report and files" }).click();
  const beside = await tab;
  await expect(beside.getByRole("link", { name: "nuskha.jpg" })).toBeVisible();
  await connected();
  expect(
    await db
      .select({ id: patientFile.id })
      .from(patientFile)
      .where(eq(patientFile.patientId, visit.patientId)),
  ).toHaveLength(1);
});
