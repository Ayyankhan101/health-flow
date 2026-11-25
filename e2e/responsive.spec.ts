import { expect, test } from "@playwright/test";

// Public pages need no seeded data, so these run against any target.
const PUBLIC_PAGES = ["/", "/clinic/login", "/patient/login", "/patient/signup", "/i"];

for (const width of [360, 390, 768, 1280]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of PUBLIC_PAGES) {
      test(`${path} has no horizontal scroll`, async ({ page }) => {
        await page.goto(path);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}

test.describe("landing header", () => {
  test.describe("below lg", () => {
    test.use({ viewport: { width: 390, height: 800 } });

    test("hides the nav and sign-in buttons behind a menu", async ({ page }) => {
      await page.goto("/");
      const header = page.locator("header").first();
      const menu = header.getByText("Menu", { exact: true });
      await expect(menu).toBeVisible();
      await expect(header.getByRole("link", { name: "How it works" })).toBeHidden();
      await expect(header.getByRole("link", { name: "Clinic sign in" })).toBeHidden();

      await menu.click();
      await expect(header.getByRole("link", { name: "How it works" })).toBeVisible();
      await expect(header.getByRole("link", { name: "Patient sign in" })).toBeVisible();
      await expect(header.getByRole("link", { name: "Clinic sign in" })).toBeVisible();
    });

    test("keeps the whole open menu inside the viewport", async ({ page }) => {
      await page.goto("/");
      const header = page.locator("header").first();
      await header.getByText("Menu", { exact: true }).click();
      const box = await header
        .getByRole("link", { name: "Open my interview" })
        .boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    });
  });

  test.describe("at lg and up", () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test("shows the nav and sign-in buttons inline, with no menu", async ({ page }) => {
      await page.goto("/");
      const header = page.locator("header").first();
      await expect(header.getByText("Menu", { exact: true })).toBeHidden();
      await expect(header.getByRole("link", { name: "How it works" })).toBeVisible();
      await expect(header.getByRole("link", { name: "Clinic sign in" })).toBeVisible();
    });
  });
});

test.describe("theme toggle", () => {
  test("is lifted off the bottom edge on a phone, and stays in the corner on desktop", async ({
    browser,
  }) => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const phonePage = await phone.newPage();
    await phonePage.goto("/patient/login");
    const phoneBox = await phonePage.getByRole("button", { name: /theme/ }).boundingBox();
    expect(phoneBox).not.toBeNull();
    // At least 56px of clear space under the button, and fully on screen.
    expect(844 - (phoneBox!.y + phoneBox!.height)).toBeGreaterThanOrEqual(56);
    expect(phoneBox!.x + phoneBox!.width).toBeLessThanOrEqual(390);
    await phone.close();

    const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desktopPage = await desktop.newPage();
    await desktopPage.goto("/patient/login");
    const desktopBox = await desktopPage.getByRole("button", { name: /theme/ }).boundingBox();
    expect(desktopBox).not.toBeNull();
    expect(800 - (desktopBox!.y + desktopBox!.height)).toBeLessThan(40);
    await desktop.close();
  });
});
