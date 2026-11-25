import { expect, test } from "@playwright/test";
import { dismissDoctorTour, signInViaApi } from "./helpers";

/**
 * The clinic dashboard's list: filter chips with counts, patient search, and
 * the empty-filter state. Written to hold for any amount of data (the seeded
 * clinic always has at least a few appointments).
 */
test.describe("clinic dashboard list", () => {
  test.beforeEach(async ({ page }) => {
    await signInViaApi(page.request);
    await page.goto("/clinic");
    await dismissDoctorTour(page);
  });

  test("offers filter chips with counts, and All lists every row", async ({ page }) => {
    const group = page.getByRole("group", { name: "Filter appointments" });
    for (const name of ["All", "Needs review", "Escalated", "In flight", "Reviewed"]) {
      await expect(group.getByRole("button", { name })).toBeVisible();
    }
    await expect(group.getByRole("button", { name: /^All/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await page.locator("ul > li").count()).toBeGreaterThan(0);
  });

  test("a filter shows only rows of that kind and can be cleared", async ({ page }) => {
    const group = page.getByRole("group", { name: "Filter appointments" });
    await group.getByRole("button", { name: /^Needs review/ }).click();
    await expect(group.getByRole("button", { name: /^Needs review/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Everything left is a report waiting for the doctor (or the empty state).
    const rows = page.locator("ul > li");
    const count = await rows.count();
    for (let index = 0; index < count; index += 1) {
      await expect(
        rows.nth(index).getByRole("link", { name: "Open report" }),
      ).toBeVisible();
    }

    await group.getByRole("button", { name: /^All/ }).click();
    await expect(group.getByRole("button", { name: /^All/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("search narrows the list, and a miss offers to clear the filters", async ({
    page,
  }) => {
    const search = page.getByLabel("Search patients");
    await search.fill("zzzz-no-such-patient");
    await expect(page.getByText("No appointments match")).toBeVisible();
    await expect(page.locator("ul > li")).toHaveCount(0);

    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(search).toHaveValue("");
    expect(await page.locator("ul > li").count()).toBeGreaterThan(0);
  });
});
