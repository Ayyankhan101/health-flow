/** The logo is on every screen, in the browser tab, on paper and in a shared link. */
import { ORIGIN } from "./env";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { LOCALES } from "@/packages/clinical-protocol";
import { aDoctor, aVisit, signIn } from "./fixtures";

const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

const sign = (page: Page) => page.locator("a.logo img");
const inFooter = (page: Page) => page.locator("footer .round-logo");
const onPage = (page: Page) => page.locator("main .round-logo");

/** Shown, and the picture itself arrived. */
async function isShown(logo: Locator) {
  await expect(logo).toBeVisible();
  await expect
    .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(100);
}

const noSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );

for (const locale of LOCALES) {
  test(`the header and the footer show the logo: ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.request.post("/api/locale", {
      data: { locale },
      headers: { origin: ORIGIN },
    });
    for (const path of ["/", "/doctors", "/no-such-page"]) {
      await page.goto(path);
      await isShown(sign(page));
      await isShown(inFooter(page));
      expect(await noSideways(page), path).toBe(true);
    }
  });
}

for (const path of ["/signin", "/register", "/join"]) {
  test(`${path} opens with the whole logo, once`, async ({ page }) => {
    await page.goto(path);
    await isShown(onPage(page));
    await expect(onPage(page)).toHaveAttribute("alt", "Shifa Flow");
    await expect(inFooter(page)).toBeHidden();
  });
}

test("the sign-in button needs no scrolling on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/signin");
  await expect(page.locator("main button[type=submit]")).toBeInViewport({ ratio: 1 });
});

test("the browser tab, the phone and a shared link have a picture", async ({ page }) => {
  await page.goto("/");
  for (const [selector, type] of [
    ['link[rel="icon"][href*="favicon.ico"]', "image/x-icon"],
    ['link[rel="icon"][href*="icon.png"]', "image/png"],
    ['link[rel="apple-touch-icon"]', "image/png"],
  ]) {
    const href = await page.locator(selector).getAttribute("href");
    const picture = await page.request.get(href!);
    expect(picture.status(), selector).toBe(200);
    expect(picture.headers()["content-type"], selector).toBe(type);
  }
  // Other apps fetch the share picture from outside: a whole address, and the right one.
  const shared = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(shared).toMatch(new RegExp(`^${ORIGIN}/opengraph-image`));
  expect((await page.request.get(shared!)).status()).toBe(200);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /Shifa Flow/,
  );
});

test("a printed page starts with the logo", async ({ page }) => {
  const doctor = await aDoctor();
  const visit = await aVisit(doctor.id, WORDS);
  await signIn(page, visit.email);
  await page.waitForURL((url) => url.pathname !== "/signin");
  await page.goto("/records");
  const printed = page.locator("body > .print-logo");
  await expect(printed).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await isShown(printed);
  await expect(inFooter(page)).toBeHidden();
  const [logo, content] = await Promise.all([
    printed.boundingBox(),
    page.locator("main").boundingBox(),
  ]);
  expect(logo!.y + logo!.height).toBeLessThanOrEqual(content!.y);
});
