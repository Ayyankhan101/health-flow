import { describe, expect, it } from "vitest";
import { CLINIC_TIME_ZONE, formatInClinicTime, sameClinicDay } from "../time";
import { groupFor } from "../appointment-list";

describe("clinic time", () => {
  it("is Karachi", () => {
    expect(CLINIC_TIME_ZONE).toBe("Asia/Karachi");
  });

  it("shows an instant as Karachi wall-clock time, whatever the machine's zone", () => {
    // 10:00 UTC is 15:00 in Karachi (UTC+5, no daylight saving).
    expect(formatInClinicTime("2026-11-25T10:00:00Z")).toContain("15:00");
    expect(formatInClinicTime("2026-11-25T20:30:00Z")).toContain("01:30");
  });

  it("renders the Karachi date, not the UTC one", () => {
    // 20:30 UTC on the 25th is already the 26th in Karachi.
    expect(formatInClinicTime("2026-11-25T20:30:00Z")).toContain("26");
  });

  it("falls back to English dates for the Roman Urdu product locale", () => {
    expect(() => formatInClinicTime("2026-11-25T10:00:00Z", "roman_ur")).not.toThrow();
    expect(formatInClinicTime("2026-11-25T10:00:00Z", "roman_ur")).toContain("15:00");
  });

  it("compares calendar days in Karachi", () => {
    // Both on the 25th in UTC, but the second is the 26th in Karachi.
    expect(sameClinicDay("2026-11-25T10:00:00Z", "2026-11-25T20:30:00Z")).toBe(false);
    expect(sameClinicDay("2026-11-25T04:00:00Z", "2026-11-25T18:00:00Z")).toBe(true);
  });
});

describe("groupFor uses the clinic's calendar day", () => {
  it("treats a Karachi-evening slot as today even when UTC has not turned over", () => {
    // now: 25 Nov 19:00 UTC = 26 Nov 00:00 Karachi.
    const now = new Date("2026-11-25T19:00:00Z");
    // 26 Nov 03:00 Karachi is later the same Karachi day.
    expect(groupFor("2026-11-25T22:00:00Z", now)).toBe("today");
    // 25 Nov 15:00 Karachi is the day before.
    expect(groupFor("2026-11-25T10:00:00Z", now)).toBe("earlier");
    // 27 Nov 09:00 Karachi is later.
    expect(groupFor("2026-11-27T04:00:00Z", now)).toBe("upcoming");
  });
});
