import { describe, expect, it } from "vitest";
import { LOCALES } from "@/packages/clinical-protocol";
import { PATIENT_COPY, interpolate, patientCopy } from "@/i18n/patient";

/**
 * AGENTS.md: every patient-facing string must exist in all four locales.
 * `en` is the reference shape; a key added there and missed elsewhere fails
 * here rather than falling back silently in front of a patient.
 */
describe("patient copy completeness", () => {
  it("has every English key, non-empty, in ur, roman_ur and ps", () => {
    const reference = Object.keys(PATIENT_COPY.en) as (keyof typeof PATIENT_COPY.en)[];

    for (const locale of LOCALES) {
      for (const key of reference) {
        const value = PATIENT_COPY[locale][key];
        expect(value, `${locale} missing ${key}`).toBeTruthy();
        if (typeof value === "string") {
          expect(value.trim().length, `${locale} ${key} is blank`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps the same key set in every locale (no extras either)", () => {
    const reference = Object.keys(PATIENT_COPY.en).sort();

    for (const locale of LOCALES) {
      expect(Object.keys(PATIENT_COPY[locale]).sort(), `${locale} keys`).toEqual(reference);
    }
  });

  it("gives every locale the same number of intro steps and consent points", () => {
    for (const locale of LOCALES) {
      expect(patientCopy(locale).introSteps, `${locale} intro steps`).toHaveLength(3);
      for (const step of patientCopy(locale).introSteps) {
        expect(step.title.trim().length, `${locale} intro step title`).toBeGreaterThan(0);
        expect(step.body.trim().length, `${locale} intro step body`).toBeGreaterThan(0);
      }
      expect(patientCopy(locale).consentPoints.length).toBeGreaterThan(0);
    }
  });
});

describe("interpolate", () => {
  it("substitutes known keys and leaves unknown ones visible", () => {
    expect(interpolate("Report for {doctor} at {clinic}", { doctor: "Dr A", clinic: "Bashir" })).toBe(
      "Report for Dr A at Bashir",
    );
    expect(interpolate("Report for {doctor}", {})).toBe("Report for {doctor}");
  });
});
