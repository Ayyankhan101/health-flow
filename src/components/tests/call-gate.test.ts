import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DoctorCall from "../DoctorCall";
import { refreshDelay, refreshFrom } from "../RefreshAt";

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
    // The button is there, switched off, so nobody looks for it in vain.
    expect(html).toMatch(/<button[^>]* disabled=""[^>]*>.*Join the call<\/button>/);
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

describe("a page that waits for the call on a computer whose clock is wrong", () => {
  beforeEach(() => void vi.useFakeTimers({ now: 0 }));
  afterEach(() => void vi.useRealTimers());

  /** The page as the server sees it: it stops waiting once the server's time has come. */
  const waiting = (at: number, clockIsFastBy: number) => {
    let loads = 0;
    let openedAfter: number | null = null;
    const stop = refreshFrom(at, () => {
      loads += 1;
      if (Date.now() - clockIsFastBy < at) return;
      openedAfter ??= Date.now() - clockIsFastBy - at;
      stop();
    });
    return () => ({ loads, openedAfter });
  };

  it("asks again until the call is open when the clock runs a few seconds fast", () => {
    const seen = waiting(60_000, 3_000);
    vi.advanceTimersByTime(5 * MINUTE);
    expect(seen().openedAfter).not.toBeNull();
    expect(seen().openedAfter!).toBeLessThan(10_000);
    expect(seen().loads).toBe(2);
  });

  it("does not load the page all the time when the clock is hours fast", () => {
    const seen = waiting(60_000, 180 * MINUTE);
    vi.advanceTimersByTime(200 * MINUTE);
    expect(seen().openedAfter!).toBeLessThan(5 * MINUTE);
    // Fewer than one load in three minutes.
    expect(seen().loads).toBeLessThan(60);
  });

  it("waits on for a date that is too far away for one timer", () => {
    const seen = waiting(60 * 24 * 60 * MINUTE, 0);
    vi.advanceTimersByTime(59 * 24 * 60 * MINUTE);
    expect(seen()).toEqual({ loads: 2, openedAfter: null });
    vi.advanceTimersByTime(2 * 24 * 60 * MINUTE);
    expect(seen()).toEqual({ loads: 3, openedAfter: 1000 });
  });
});
