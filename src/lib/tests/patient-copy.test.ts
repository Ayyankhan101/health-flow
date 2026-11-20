import { describe, expect, it } from "vitest";
import { LOCALES } from "@/packages/clinical-protocol";
import {
  PATIENT_COPY,
  authErrorCopy,
  bookingErrorCopy,
  interpolate,
  patientCopy,
} from "@/i18n/patient";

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

describe("authErrorCopy", () => {
  it("maps every server error code to a non-empty sentence in every locale", () => {
    const codes = [
      "name_required",
      "weak_password",
      "email_taken",
      "invalid_credentials",
      "not_verified",
      "invalid_code",
      "rate_limited",
      "cross_origin",
      "network",
    ];
    for (const locale of LOCALES) {
      for (const code of codes) {
        const sentence = authErrorCopy(locale, code);
        expect(sentence.trim().length, `${locale} ${code}`).toBeGreaterThan(0);
        // The raw code must never reach a patient's screen.
        expect(sentence, `${locale} ${code}`).not.toBe(code);
      }
    }
  });

  it("falls back to the generic sentence for an unknown code", () => {
    for (const locale of LOCALES) {
      expect(authErrorCopy(locale, "something_new")).toBe(patientCopy(locale).errorGeneric);
    }
  });

  it("actually differs between locales (not an English fallback)", () => {
    expect(authErrorCopy("en", "invalid_credentials")).not.toBe(
      authErrorCopy("ur", "invalid_credentials"),
    );
    expect(authErrorCopy("en", "invalid_credentials")).not.toBe(
      authErrorCopy("ps", "invalid_credentials"),
    );
  });
});

/**
 * Booking (Phase 3) follows the same rule as auth: the server returns stable
 * codes and the client picks the sentence per locale.
 */
describe("bookingErrorCopy", () => {
  it("maps every server error code to a non-empty sentence in every locale", () => {
    const codes = ["doctor_unavailable", "invalid_time", "cross_origin", "network"];
    for (const locale of LOCALES) {
      for (const code of codes) {
        const sentence = bookingErrorCopy(locale, code);
        expect(sentence.trim().length, `${locale} ${code}`).toBeGreaterThan(0);
        expect(sentence, `${locale} ${code}`).not.toBe(code);
      }
    }
  });

  it("falls back to the generic sentence for an unknown code", () => {
    for (const locale of LOCALES) {
      expect(bookingErrorCopy(locale, "something_new")).toBe(patientCopy(locale).errorGeneric);
    }
  });

  it("actually differs between locales (not an English fallback)", () => {
    expect(bookingErrorCopy("en", "doctor_unavailable")).not.toBe(
      bookingErrorCopy("ur", "doctor_unavailable"),
    );
    expect(bookingErrorCopy("en", "invalid_time")).not.toBe(
      bookingErrorCopy("ps", "invalid_time"),
    );
  });
});
