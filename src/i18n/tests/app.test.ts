import { describe, expect, it } from "vitest";
import { LOCALES } from "@/packages/clinical-protocol";
import { APP_COPY, SPECIALTIES, errorText, noticeKey, translator } from "../app";

describe("application copy", () => {
  it("has every key in every language", () => {
    const gaps = Object.entries(APP_COPY).flatMap(([key, copy]) =>
      LOCALES.filter((locale) => !copy[locale]?.trim()).map(
        (locale) => `${key}.${locale}`,
      ),
    );
    expect(gaps).toEqual([]);
  });

  it("names every specialty in every language", () => {
    const gaps = SPECIALTIES.flatMap((specialty) =>
      LOCALES.filter(
        (locale) => !specialty.label[locale]?.trim() || !specialty.short[locale]?.trim(),
      ).map((locale) => `${specialty.value}.${locale}`),
    );
    expect(gaps).toEqual([]);
  });

  it("says the service is not for emergencies in each language", () => {
    for (const locale of LOCALES) {
      expect(translator(locale)("notEmergencyService")).toContain("HealthFlow");
    }
  });

  it("tells visitors in every language that demo data is fictional and not to enter real details", () => {
    for (const locale of LOCALES) {
      expect(translator(locale)("demoBanner").length).toBeGreaterThan(40);
    }
    expect(APP_COPY.demoBanner.en).toMatch(/fictional/i);
    expect(APP_COPY.demoBanner.en).toMatch(/do not enter real/i);
    expect(APP_COPY.demoBanner.en).toMatch(/not real consultations/i);
  });

  it("words a notification it does not know generically instead of failing the page", () => {
    expect(noticeKey("appointment_booked")).toBe("notice_appointment_booked");
    expect(noticeKey("a_kind_from_a_newer_release")).toBe("notice_other");
    for (const locale of LOCALES) {
      expect(
        translator(locale)(noticeKey("a_kind_from_a_newer_release")).length,
      ).toBeGreaterThan(5);
    }
  });

  it("explains a refused request, and falls back for a code it does not know", () => {
    expect(errorText("en", "slot_taken")).toBe(APP_COPY.err_slot_taken.en);
    expect(errorText("ur", "something_new")).toBe(APP_COPY.err_server_error.ur);
  });
});
