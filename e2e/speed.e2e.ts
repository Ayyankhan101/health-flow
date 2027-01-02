/**
 * What keeps the pages quick on a phone: small pictures, our own fonts, no second
 * download, and a sign at once that a tap was heard.
 */
import { ORIGIN } from "./env";
import { expect, test, type Page } from "@playwright/test";
import { db } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { translator } from "@/i18n/app";
import { aDoctor, aVisit, chooseTime, signIn, t } from "./fixtures";

const LANGUAGES = ["en", "ur", "roman_ur", "ps"];
/** A warning ends the questions, so a report with these words is ready at once. */
const WARNED = "I have severe chest pain since this morning.";

test("the home page sends a phone small pictures", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  const page = await context.newPage();
  const sizes: Record<string, number> = {};
  page.on("response", async (response) => {
    const { pathname } = new URL(response.url());
    if (/^\/img\/[^/]+$/.test(pathname)) sizes[pathname] = (await response.body()).length;
  });
  await page.goto("/");
  await page.locator(".specialty").last().scrollIntoViewIfNeeded();
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");

  const isLogo = (path: string) => path.startsWith("/img/logo-");
  const weight = (paths: string[]) => paths.reduce((sum, path) => sum + sizes[path], 0);
  const logos = Object.keys(sizes).filter(isLogo);
  const pictures = Object.keys(sizes).filter((path) => !isLogo(path));
  expect(pictures).toHaveLength(12);
  expect(pictures).toContain("/img/hero-560.webp");
  expect(weight(pictures)).toBeLessThan(120_000);
  // Every page carries these two: the sign in the header, the whole logo in the footer.
  expect(logos.sort()).toEqual(["/img/logo-round.webp", "/img/logo-sign.webp"]);
  expect(weight(logos)).toBeLessThan(20_000);
  for (const image of await page.locator(".model, .service img, .specpic img").all()) {
    expect(
      await image.evaluate((img: HTMLImageElement) => img.naturalWidth),
    ).toBeGreaterThan(0);
  }
  await context.close();
});

test("the home tiles do not jump when their pictures arrive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route("**/img/service-*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  const title = page.locator(".service h3").first();
  const before = (await title.boundingBox())!.y;
  arrive();
  await page.waitForLoadState("load");
  expect((await title.boundingBox())!.y).toBeCloseTo(before, 0);
});

for (const language of LANGUAGES) {
  test(`a page in ${language} asks no other site for anything`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: "hf_lang", value: language, url: ORIGIN }]);
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    expect(asked.filter((url) => !url.startsWith(`${ORIGIN}/`))).toEqual([]);
    const rightToLeft = language === "ur" || language === "ps";
    // The small file alone: the larger one is for letters of other languages.
    expect(asked.filter((url) => url.includes("/fonts/noto-naskh"))).toEqual(
      rightToLeft ? [`${ORIGIN}/fonts/noto-naskh-urdu-pashto.woff2`] : [],
    );
    expect(
      await page.evaluate(() =>
        [...document.fonts].some(
          (font) => font.family.includes("Noto Naskh Arabic") && font.status === "loaded",
        ),
      ),
    ).toBe(rightToLeft);
  });
}

test("the Urdu font is small, and a letter of another language still gets the full one", async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: "hf_lang", value: "ur", url: ORIGIN }]);
  const sizes: Record<string, number> = {};
  page.on("response", async (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/fonts/noto")) {
      sizes[pathname] = (await response.body()).length;
    }
  });
  await page.goto("/signin");
  await page.waitForLoadState("networkidle");
  expect(sizes["/fonts/noto-naskh-urdu-pashto.woff2"]).toBeLessThan(28_000);

  // A Sindhi letter in a name.
  await page.evaluate(() => document.querySelector("h1")!.append(" \u0684"));
  await expect.poll(() => Object.keys(sizes)).toContain("/fonts/noto-naskh-arabic.woff2");
});

test("the Urdu font does not wait for the Latin one", async ({ page, context }) => {
  await context.addCookies([{ name: "hf_lang", value: "ur", url: ORIGIN }]);
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route("**/fonts/dm-sans-*", async (route) => {
    await held;
    await route.continue();
  });
  const urdu = page.waitForRequest("**/fonts/noto-naskh-*", { timeout: 5000 });
  await page.goto("/signin", { waitUntil: "domcontentloaded" });
  await urdu;
  arrive();
});

test("pictures and fonts are kept for a week, pages never", async ({ request }) => {
  const kept = async (path: string) =>
    (await request.get(path)).headers()["cache-control"];
  for (const path of [
    "/img/hero.webp",
    "/img/people/doctor01.webp",
    "/fonts/dm-sans-400.woff2",
    "/fonts/noto-naskh-arabic.woff2",
    "/fonts/noto-naskh-urdu-pashto.woff2",
  ]) {
    expect(await kept(path), path).toBe("public, max-age=604800");
  }
  for (const path of ["/", "/doctors", "/signin"]) {
    expect(await kept(path), path).toContain("no-store");
  }
});

test.describe("while the next page is on its way", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async () => {
    await db.delete(rateLimit);
  });

  /** Pages asked for from here on take a while, as on a poor connection. */
  const slowPages = (page: Page) =>
    page.route("**/*", async (route) => {
      if (route.request().headers()["rsc"]) await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
  const bar = (page: Page) => page.locator(".page-loading");

  test("a tap in the phone menu shows the bar until the page is there", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(bar(page)).toHaveCount(0);
    await slowPages(page);
    await page.getByRole("button", { name: t("menu") }).click();
    await page
      .getByRole("navigation")
      .getByRole("link", { name: t("navDoctors") })
      .click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await expect(page).toHaveURL(/\/doctors$/);
    await expect(bar(page)).toHaveCount(0);
  });

  test("the account menu closes, and the bar stays", async ({ page }) => {
    const { email } = await aVisit((await aDoctor()).id, WARNED);
    await signIn(page, email, "/");
    await slowPages(page);
    await page.getByRole("button", { name: t("account") }).click();
    const profile = page.getByRole("link", { name: t("navProfile") });
    await profile.click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await expect(profile).toBeHidden();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(bar(page)).toHaveCount(0);
  });

  test("changing the language shows the bar", async ({ page }) => {
    await page.goto("/signin");
    await slowPages(page);
    await page.getByRole("button", { name: t("language") }).click();
    await page.getByRole("button", { name: "اردو" }).click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("heading", { name: translator("ur")("signIn") }),
    ).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
  });

  test("a button cannot be pressed again before the page shows the result", async ({
    page,
  }) => {
    const { email } = await aVisit((await aDoctor()).id, WARNED);
    await signIn(page, email, "/");
    await page.goto("/appointments");
    await slowPages(page);
    const cancel = page.getByRole("button", { name: t("cancel"), exact: true });
    await cancel.click();
    const answered = page.waitForResponse((r) => r.url().endsWith("/cancel"));
    await page
      .getByRole("dialog")
      .getByRole("button", { name: t("cancel"), exact: true })
      .click();
    await answered;
    await page.waitForTimeout(300);
    await expect(cancel).toBeDisabled({ timeout: 100 });
    await expect(bar(page)).toBeVisible({ timeout: 100 });
    await expect(cancel).toHaveCount(0);
  });

  test("after a new time is chosen, the bar shows until the list is new", async ({
    page,
  }) => {
    const { email } = await aVisit((await aDoctor()).id, WARNED);
    await signIn(page, email, "/");
    await page.goto("/appointments");
    await slowPages(page);
    await page.getByRole("button", { name: t("reschedule") }).click();
    const picker = page.getByRole("dialog", { name: t("chooseTime") });
    await picker
      .getByRole("button", { name: /^\d{1,2}:\d{2}/ })
      .first()
      .click();
    await picker.getByRole("button", { name: t("confirmNewTime") }).click();
    await picker.getByRole("button", { name: t("navAppointments") }).click();
    await expect(picker).toHaveCount(0);
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await expect(bar(page)).toHaveCount(0);
  });

  test("the language buttons beside the question show the bar", async ({ page }) => {
    const { email } = await aVisit((await aDoctor()).id, WARNED);
    await signIn(page, email, "/");
    await page.goto("/intake");
    await slowPages(page);
    await page.getByRole("button", { name: "Roman Urdu" }).click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await expect(bar(page)).toHaveCount(0);
  });

  test("the bar shows above an open window too", async ({ page }) => {
    const doctor = await aDoctor();
    const picker = await chooseTime(page, doctor.name);
    await slowPages(page);
    await picker.getByRole("link", { name: t("signInToBook") }).click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    // An open window covers everything that is not in the browser's top layer.
    expect(await bar(page).evaluate((el) => el.matches(":popover-open"))).toBe(true);
    await expect(page).toHaveURL(/\/signin/);
    await expect(bar(page)).toHaveCount(0);
  });

  test("a slow save does not hold up the next tap", async ({ page }) => {
    await page.goto("/signin");
    await page.route("**/api/theme", async (route) => {
      await new Promise((r) => setTimeout(r, 6000));
      await route.continue().catch(() => {});
    });
    await page.getByRole("button", { name: t("darkMode") }).click();
    await expect(bar(page)).toBeVisible({ timeout: 700 });
    await page.locator("a.logo").click();
    await expect(page).toHaveURL(/:\d+\/$/, { timeout: 3000 });
  });

  test("with less motion asked for, a quick page still does not flash the bar", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/signin");
    await slowPages(page);
    await page.locator("a.logo").click();
    await expect(bar(page)).toHaveCSS("animation-delay", "0.15s");
    await expect(bar(page)).toHaveCSS("animation-name", "page-loading-still");
  });
});
