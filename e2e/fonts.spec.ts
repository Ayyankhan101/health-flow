import { expect, test } from "@playwright/test";

test("loads no stylesheet or font from Google", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (request) => hosts.add(new URL(request.url()).hostname));

  await page.goto("/");
  await page.waitForLoadState("networkidle");

  expect(
    [...hosts].filter((host) => host.includes("googleapis") || host.includes("gstatic")),
  ).toEqual([]);
});

test("serves the Urdu face from the app itself when a page uses it", async ({ page }) => {
  const fontUrls: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "font") fontUrls.push(response.url());
  });

  await page.goto("/");
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<p lang="ur" id="ur-probe">ٹھیک ہے</p>');
  });
  await page.waitForFunction(() => document.fonts.status === "loaded");

  const family = await page.locator("#ur-probe").evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toMatch(/Nastaliq/i);

  const origin = new URL(page.url()).origin;
  expect(fontUrls.length).toBeGreaterThan(0);
  expect(fontUrls.every((url) => new URL(url).origin === origin)).toBe(true);
});
