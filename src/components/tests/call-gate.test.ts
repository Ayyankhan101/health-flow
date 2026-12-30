import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import DoctorCall from "../DoctorCall";
import { refreshDelay } from "../RefreshAt";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const MINUTE = 60_000;
const startsAt = new Date("2026-12-30T10:00:00.000Z");
const visit = {
  id: "visit",
  status: "confirmed" as const,
  startsAt,
  durationMinutes: 30,
};
const at = (minutes: number) => new Date(startsAt.getTime() + minutes * MINUTE);
const render = (now: Date, unreviewed = false) =>
  renderToStaticMarkup(createElement(DoctorCall, { visit, unreviewed, now }));

describe("the doctor's way into a call", () => {
  it("names the time the call opens, in Pakistan time, until it does", () => {
    const html = render(at(-60 * 24));
    expect(html).not.toContain("/call");
    expect(html).toContain("The call opens at");
    expect(html).toContain("(PKT)");
    // 09:50 UTC is 14:50 in Pakistan.
    expect(html).toContain("14:50");
  });

  it("offers the call ten minutes before the start", () => {
    expect(render(at(-11))).not.toContain("/call");
    expect(render(at(-10))).toContain('href="/appointments/visit/call"');
  });

  it("asks for the review instead of the button when the answers are not reviewed", () => {
    const html = render(at(-5), true);
    expect(html).toContain("Review the report to open the call.");
    expect(html).not.toContain("/call");
  });

  it("offers nothing once the visit is long over", () => {
    expect(render(at(24 * 60))).toBe("");
  });
});

describe("the timer that loads the page when the call opens", () => {
  it("waits for the time, a moment longer", () => {
    expect(refreshDelay(10_000, 4_000)).toBe(7_000);
  });

  it("does not wait for a time that has passed", () => {
    expect(refreshDelay(1_000, 50_000)).toBe(0);
  });

  it("stays inside what setTimeout can keep, for a far date", () => {
    const farAway = Date.now() + 400 * 24 * 60 * MINUTE;
    expect(refreshDelay(farAway, Date.now())).toBeLessThanOrEqual(2 ** 31 - 1);
    expect(refreshDelay(farAway, Date.now())).toBeGreaterThan(0);
  });
});
