import { describe, expect, it } from "vitest";
import { LOCALES } from "@/packages/clinical-protocol";
import {
  PATIENT_COPY,
  authErrorCopy,
  bookingErrorCopy,
  draftErrorCopy,
  interpolate,
  patientCopy,
  paymentErrorCopy,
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
      expect(Object.keys(PATIENT_COPY[locale]).sort(), `${locale} keys`).toEqual(
        reference,
      );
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

/**
 * The screens a patient hits when something is wrong (bad link, emergency)
 * used to be English-only. A reader of one language must never be stranded.
 */
describe("failure-moment copy", () => {
  const keys = [
    "emergencyLabel",
    "urgentLabel",
    "entryTitle",
    "entryBody",
    "entryCodeLabel",
    "entryCodePlaceholder",
    "entryOpen",
    "entryBadCode",
    "agreeStart",
    "back",
    "footer",
    "agreeSpeak",
    "consentDetails",
    "answerOther",
    "stopYes",
    "stopNo",
    "inviteMessage",
    "callClinic",
  ] as const;

  it("exists and is localised in every locale", () => {
    for (const locale of LOCALES) {
      for (const key of keys) {
        expect(
          patientCopy(locale)[key].trim().length,
          `${locale} ${key}`,
        ).toBeGreaterThan(0);
      }
    }
    for (const key of keys) {
      expect(patientCopy("ur")[key], `ur ${key} is an English fallback`).not.toBe(
        patientCopy("en")[key],
      );
      expect(patientCopy("ps")[key], `ps ${key} is an English fallback`).not.toBe(
        patientCopy("en")[key],
      );
    }
  });
});

describe("invite message", () => {
  it("carries the clinic and the link in every locale", () => {
    for (const locale of LOCALES) {
      const message = patientCopy(locale).inviteMessage;
      expect(message, `${locale} {clinic}`).toContain("{clinic}");
      expect(message, `${locale} {link}`).toContain("{link}");
    }
  });
});

describe("interpolate", () => {
  it("substitutes known keys and leaves unknown ones visible", () => {
    expect(
      interpolate("Report for {doctor} at {clinic}", {
        doctor: "Dr A",
        clinic: "Bashir",
      }),
    ).toBe("Report for Dr A at Bashir");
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
      expect(authErrorCopy(locale, "something_new")).toBe(
        patientCopy(locale).errorGeneric,
      );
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
      expect(bookingErrorCopy(locale, "something_new")).toBe(
        patientCopy(locale).errorGeneric,
      );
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

/**
 * The AI draft (Phase 4) opens the interview from the dashboard; its errors
 * are stable codes like every other patient endpoint.
 */
describe("draftErrorCopy", () => {
  it("maps every server error code to a non-empty sentence in every locale", () => {
    const codes = [
      "appointment_not_found",
      "invalid_template",
      "already_finished",
      "cross_origin",
      "network",
    ];
    for (const locale of LOCALES) {
      for (const code of codes) {
        const sentence = draftErrorCopy(locale, code);
        expect(sentence.trim().length, `${locale} ${code}`).toBeGreaterThan(0);
        expect(sentence, `${locale} ${code}`).not.toBe(code);
      }
    }
  });

  it("falls back to the generic sentence for an unknown code", () => {
    for (const locale of LOCALES) {
      expect(draftErrorCopy(locale, "something_new")).toBe(
        patientCopy(locale).errorGeneric,
      );
    }
  });

  it("actually differs between locales (not an English fallback)", () => {
    expect(draftErrorCopy("en", "appointment_not_found")).not.toBe(
      draftErrorCopy("ur", "appointment_not_found"),
    );
    expect(draftErrorCopy("en", "already_finished")).not.toBe(
      draftErrorCopy("ps", "already_finished"),
    );
  });
});

/**
 * Payment errors (Phase 5) follow the same rule once more: stable codes
 * from the server, the sentence chosen per locale here.
 */
describe("paymentErrorCopy", () => {
  it("maps every server error code to a non-empty sentence in every locale", () => {
    const codes = [
      "appointment_not_found",
      "draft_not_ready",
      "already_paid",
      "payment_not_found",
      "payment_failed",
      "cross_origin",
      "network",
    ];
    for (const locale of LOCALES) {
      for (const code of codes) {
        const sentence = paymentErrorCopy(locale, code);
        expect(sentence.trim().length, `${locale} ${code}`).toBeGreaterThan(0);
        expect(sentence, `${locale} ${code}`).not.toBe(code);
      }
    }
  });

  it("falls back to the generic sentence for an unknown code", () => {
    for (const locale of LOCALES) {
      expect(paymentErrorCopy(locale, "something_new")).toBe(
        patientCopy(locale).errorGeneric,
      );
    }
  });

  it("actually differs between locales (not an English fallback)", () => {
    expect(paymentErrorCopy("en", "draft_not_ready")).not.toBe(
      paymentErrorCopy("ur", "draft_not_ready"),
    );
    expect(paymentErrorCopy("en", "payment_failed")).not.toBe(
      paymentErrorCopy("ps", "payment_failed"),
    );
  });
});
