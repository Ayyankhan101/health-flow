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
  await logo.scrollIntoViewIfNeeded();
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

test("the heartbeat line in the header is white, also on the dark look", async ({
  page,
}) => {
  await page.goto("/");
  const white = await sign(page).evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const pen = canvas.getContext("2d")!;
    pen.drawImage(img, 0, 0);
    const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 250 && Math.min(data[i], data[i + 1], data[i + 2]) > 235) count++;
    return count;
  });
  expect(white).toBeGreaterThan(150);
});

test("the page does not wait for the big logo at its bottom", async ({ page }) => {
  await page.route("**/img/logo-round*", () => {}); // never answered
  await page.goto("/", { waitUntil: "load", timeout: 15_000 });
  await isShown(sign(page));
});

for (const path of ["/signin", "/register", "/join"]) {
  test(`${path} opens with the whole logo, once`, async ({ page }) => {
    await page.goto(path);
    await isShown(onPage(page));
    await expect(onPage(page)).toHaveAttribute("alt", "Shifa Flow");
    await expect(inFooter(page)).toBeHidden();
    await page.emulateMedia({ media: "print" });
    await isShown(onPage(page));
    await expect(page.locator("body > .print-logo")).toBeHidden();
  });
}

test("the sign-in button needs no scrolling on a small phone", async ({ page }) => {
  // 360 x 640, less the demo notice that the test server does not show.
  await page.setViewportSize({ width: 360, height: 530 });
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
  expect(shared!.startsWith(`${ORIGIN}/opengraph-image`), shared!).toBe(true);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
    "content",
    "Shifa Flow",
  );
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
  // Already here before the print starts: a page does not wait for a picture once it prints.
  await expect
    .poll(() => printed.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(100);
  await page.emulateMedia({ media: "print" });
  await isShown(printed);
  await expect(inFooter(page)).toBeHidden();
  const [logo, content] = await Promise.all([
    printed.boundingBox(),
    page.locator("main").boundingBox(),
  ]);
  expect(logo!.y + logo!.height).toBeLessThanOrEqual(content!.y);
});
