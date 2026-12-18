import { describe, expect, it } from "vitest";
import { LOCALES } from "@/packages/clinical-protocol";
import { APP_COPY, SPECIALTIES, errorText, translator } from "../app";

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

  it("explains a refused request, and falls back for a code it does not know", () => {
    expect(errorText("en", "slot_taken")).toBe(APP_COPY.err_slot_taken.en);
    expect(errorText("ur", "something_new")).toBe(APP_COPY.err_server_error.ur);
  });
});
