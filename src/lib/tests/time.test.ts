import { describe, expect, it } from "vitest";
import {
  CLINIC_TIME_ZONE,
  addClinicDays,
  clinicDay,
  clinicClock,
  formatClinicDay,
  formatInClinicTime,
  inPashto,
  sameClinicDay,
} from "../time";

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
    expect(formatInClinicTime("2026-11-25T20:30:00Z")).toMatch(/\b26\b/);
  });

  it("names the year, because a health record is kept for years", () => {
    for (const locale of ["en", "en-GB", "ur", "roman_ur"]) {
      expect(formatInClinicTime("2025-11-25T10:00:00Z", locale), locale).toContain(
        "2025",
      );
    }
    expect(formatInClinicTime("2025-11-25T10:00:00Z", "ps")).toContain("۲۰۲۵");
  });

  it("falls back to English dates for the Roman Urdu product locale", () => {
    expect(() => formatInClinicTime("2026-11-25T10:00:00Z", "roman_ur")).not.toThrow();
    expect(formatInClinicTime("2026-11-25T10:00:00Z", "roman_ur")).toContain("15:00");
  });

  it("keeps to the calendar used in Pakistan, also in Pashto", () => {
    // Plain Pashto is read as Afghanistan's, where this is the 4th of another month.
    const digits = (text: string) =>
      text.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
    for (const locale of ["en", "ur", "roman_ur", "ps"]) {
      const shown = digits(formatInClinicTime("2026-11-25T10:00:00Z", locale));
      expect(shown, locale).toContain("25");
      const month = digits(
        formatClinicDay("2026-11-25", locale, { month: "long", year: "numeric" }),
      );
      expect(month, locale).toContain("2026");
    }
  });

  it("puts the names in Pashto that a browser without them leaves out", () => {
    const plain = (text: string) => text.replace(/\s/g, " ");
    // What Chrome writes for these, next to what the server writes.
    expect(inPashto("2026 M07 6, Mon 11:05 AM")).toBe(
      plain(formatInClinicTime("2026-07-06T06:05:00Z", "ps")),
    );
    expect(inPashto("7:07 PM")).toBe(plain(clinicClock("2026-12-30T14:07:00Z", "ps")));
    for (let month = 1; month <= 12; month += 1) {
      const mm = String(month).padStart(2, "0");
      expect(inPashto(`2026 M${mm}`)).toBe(
        formatClinicDay(`2026-${mm}-10`, "ps", { month: "long", year: "numeric" }),
      );
    }
    for (const [index, day] of [
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ].entries()) {
      expect(inPashto(day)).toBe(
        formatClinicDay(`2026-01-${String(4 + index).padStart(2, "0")}`, "ps", {
          weekday: "short",
        }),
      );
    }
    // A browser that knows Pashto is left alone.
    expect(inPashto("۲۰۲۶ جولای ۶")).toBe("۲۰۲۶ جولای ۶");
  });

  it("compares calendar days in Karachi", () => {
    // Both on the 25th in UTC, but the second is the 26th in Karachi.
    expect(sameClinicDay("2026-11-25T10:00:00Z", "2026-11-25T20:30:00Z")).toBe(false);
    expect(sameClinicDay("2026-11-25T04:00:00Z", "2026-11-25T18:00:00Z")).toBe(true);
  });
});

describe("booking calendar", () => {
  it("steps Karachi calendar days across a year end", () => {
    expect(addClinicDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addClinicDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("shows a clock time in Karachi", () => {
    expect(clinicClock("2026-12-17T11:30:00Z")).toMatch(/^4:30\s?pm$/i);
  });

  it("formats a day key without drifting into the neighbouring day", () => {
    expect(
      formatClinicDay("2026-12-17", "en", { weekday: "short", day: "numeric" }),
    ).toMatch(/Thu.*17|17.*Thu/);
  });
});

describe("a day from the address bar", () => {
  it("is kept only when it is one real day", () => {
    expect(clinicDay("2026-12-27")).toBe("2026-12-27");
    for (const value of [
      undefined,
      "",
      "27/12/2026",
      "2026-02-31",
      "2026-13-45",
      ["a"],
    ]) {
      expect(clinicDay(value), String(value)).toBeUndefined();
    }
  });
});
