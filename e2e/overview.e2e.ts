/** The administrator's overview: what changes the chart, and where a number leads. */
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { PASSWORD, aDoctor, anAdmin, signIn } from "./fixtures";
import { db } from "@/db/client";
import { appointment } from "@/db/schema";
import { registerPatient } from "@/lib/server/accounts";
import { clinicDayKey, formatClinicDay } from "@/lib/time";

const DAY = 24 * 60 * 60_000;
const nameOf = (key: string) =>
  formatClinicDay(key, "en-GB", { weekday: "long", day: "numeric", month: "long" });

/**
 * Twelve visits twenty days ago, one the day after and two the day after that, early and
 * late, so that the table of busy times is at its widest. With a doctor of their own.
 */
async function pastVisits() {
  const doctor = await aDoctor();
  const { userId: patientId } = await registerPatient({
    fullName: "Overview Patient",
    email: `overview-${randomUUID()}@example.test`,
    password: PASSWORD,
    locale: "en",
  });
  const busy = clinicDayKey(new Date(Date.now() - 20 * DAY));
  const next = clinicDayKey(new Date(Date.now() - 19 * DAY));
  const wide = clinicDayKey(new Date(Date.now() - 18 * DAY));
  const at = (day: string, slot: number) =>
    new Date(Date.parse(`${day}T10:00:00+05:00`) + slot * 20 * 60_000);
  const statuses = [
    ...Array<"completed">(8).fill("completed"),
    ...Array<"confirmed">(3).fill("confirmed"),
    "cancelled" as const,
  ];
  await db.insert(appointment).values([
    ...statuses.map((status, slot) => ({
      patientId,
      doctorId: doctor.id,
      startsAt: at(busy, slot),
      durationMinutes: 20,
      status,
    })),
    ...[at(next, 0), at(wide, -30), at(wide, 36)].map((startsAt) => ({
      patientId,
      doctorId: doctor.id,
      startsAt,
      durationMinutes: 20,
      status: "completed" as const,
    })),
  ]);
  return { doctor, busy, next };
}

let past: Awaited<ReturnType<typeof pastVisits>>;
test.beforeAll(async () => {
  past = await pastVisits();
});

test("the chart answers to keys, to its names and to a click, and leads to the same visits", async ({
  page,
}) => {
  const { doctor, busy, next } = past;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signIn(page, (await anAdmin()).email, "/admin");

  const chart = page.getByRole("slider", { name: "Visits over time" });
  const all = `${nameOf(busy)}: 12 visits, 8 completed, 3 not closed, 1 cancelled`;
  // Pointed at, because another test's visits could make another day the busiest.
  await chart.locator(".column").nth(8).hover();
  await expect(chart).toHaveAttribute("aria-valuetext", all);
  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect(chart).toHaveAttribute(
    "aria-valuetext",
    `${nameOf(next)}: 1 visit, 1 completed`,
  );
  await page.keyboard.press("ArrowLeft");
  await expect(chart).toHaveAttribute("aria-valuetext", all);

  // One outcome alone: the number, the chart and the list all follow.
  const notClosed = page.getByRole("button", { name: /^Not closed/ });
  await notClosed.click();
  await expect(notClosed).toHaveAttribute("aria-pressed", "true");
  await expect(chart).toHaveAttribute("aria-valuetext", `${nameOf(busy)}: 3 not closed`);
  await chart.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`status=not\\+closed&day=${busy}$`));
  const rows = page.getByRole("row").filter({ hasText: doctor.name });
  await expect(rows).toHaveCount(3);

  await page.goto("/admin");
  const bar = chart.locator(".column").nth(8);
  await bar.click();
  await expect(page).toHaveURL(new RegExp(`/admin/appointments\\?day=${busy}$`));
  await expect(rows).toHaveCount(12);
  expect(errors).toEqual([]);
});

test("another range changes the numbers and keeps the place on the page", async ({
  page,
}) => {
  await signIn(page, (await anAdmin()).email, "/admin");
  await page.getByRole("link", { name: "12 weeks" }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await page.getByRole("link", { name: "12 weeks" }).click();
  await expect(page).toHaveURL(/\?days=84$/);
  await expect(page.getByRole("heading", { name: "Visits each week" })).toBeVisible();
  await expect(page.getByRole("link", { name: "12 weeks" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  test("a tap reads a day out without leaving, and nothing is wider than the screen", async ({
    page,
  }) => {
    const { busy, next } = past;
    await signIn(page, (await anAdmin()).email, "/admin");
    const chart = page.getByRole("slider", { name: "Visits over time" });
    await chart.scrollIntoViewIfNeeded();
    await chart.locator(".column").nth(9).tap();
    await expect(chart).toHaveAttribute(
      "aria-valuetext",
      new RegExp(`^${nameOf(next)}: `),
    );
    await expect(page).toHaveURL(/\/admin$/);
    await chart.locator(".column").nth(8).tap();
    await page.getByRole("link", { name: "Open the list" }).tap();
    await expect(page).toHaveURL(new RegExp(`day=${busy}$`));
    for (const range of ["7", "28", "84"]) {
      await page.goto(`/admin?days=${range}`);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        range,
      ).toBeLessThanOrEqual(320);
    }
  });
});
