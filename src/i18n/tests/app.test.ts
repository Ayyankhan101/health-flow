import { describe, expect, it } from "vitest";
import { LOCALES, intakeTemplateFor } from "@/packages/clinical-protocol";
import {
  APP_COPY,
  SPECIALTIES,
  errorText,
  noticeKey,
  recordLabel,
  translator,
} from "../app";

describe("application copy", () => {
  it("has every key in every language", () => {
    const gaps = Object.entries(APP_COPY).flatMap(([key, copy]) =>
      LOCALES.filter((locale) => !copy[locale]?.trim()).map(
        (locale) => `${key}.${locale}`,
      ),
    );
    expect(gaps).toEqual([]);
  });

  it("keeps the blanks to fill in, such as {n}, in every language", () => {
    const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    const gaps = Object.entries(APP_COPY).flatMap(([key, copy]) =>
      LOCALES.filter((locale) => blanks(copy[locale]) !== blanks(copy.en)).map(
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

  it("has questions for every specialty a doctor can have", () => {
    for (const specialty of SPECIALTIES) {
      expect(intakeTemplateFor(specialty.value).specialty).toBe(specialty.value);
    }
  });

  it("says the service is not for emergencies in each language", () => {
    for (const locale of LOCALES) {
      expect(translator(locale)("notEmergencyService")).toContain("Shifa Flow");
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
    expect(noticeKey("appointment_lapsed")).toBe("notice_appointment_lapsed");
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

  it("names the microphone button Voice, in every language", () => {
    expect(APP_COPY.dictate).toEqual({
      en: "Voice",
      ur: "آواز",
      roman_ur: "Awaaz",
      ps: "غږ",
    });
  });

  it("keeps the doctor's name and the medicine count in the health record row texts", () => {
    for (const locale of LOCALES) {
      expect(APP_COPY.writtenBy[locale], `writtenBy.${locale}`).toContain("{doctor}");
      expect(APP_COPY.medicineCount[locale], `medicineCount.${locale}`).toContain(
        "{count}",
      );
    }
  });

  it("explains each refusal the booking flow can give, not with the generic error", () => {
    for (const code of ["too_late_to_add_report", "appointment_has_report"]) {
      for (const locale of LOCALES) {
        expect(errorText(locale, code)).not.toBe(APP_COPY.err_server_error[locale]);
      }
    }
  });

  it("tells a doctor what is wrong with a question", () => {
    for (const code of [
      "no_questions",
      "too_many_questions",
      "unknown_question",
      "question_language_missing",
      "question_too_long",
      "question_line_break",
      "question_wrong_letters",
      "question_twice",
      "question_names_illness",
      "no_translations_left",
    ]) {
      expect(errorText("en", code), code).not.toBe(APP_COPY.err_server_error.en);
    }
  });

  it("keeps jargon out of the English patient screens", () => {
    const jargon =
      /intake|excerpt|extracted|expanded|specialt|consent|withdraw|reschedule|qualification|assessment|frequency|duration|follow-up|dictate|credential|submit|attach/i;
    const keys = [
      "serviceIntake",
      "serviceIntakeAction",
      "intakeTitle",
      "intakeLead",
      "questionsTitle",
      "questionsLead",
      "askedAgain",
      "checkLead",
      "approveAndSend",
      "approveAndSave",
      "otherFieldAnswered",
      "somethingElse",
      "answersSentTo",
      "blockAnswersHint",
      "blockWordsHint",
      "reviewDetails",
      "consentTitle",
      "withdrawConsent",
      "consentGiven",
      "consentNotGiven",
      "browseSpecialty",
      "allSpecialties",
      "qualifications",
      "registrationNumber",
      "reschedule",
      "assessment",
      "followUp",
      "frequency",
      "duration",
      "notReviewed",
      "reviewed",
      "summaryTitle",
      "reportLead",
      "sendTo",
      "sendChanges",
      "changesSent",
      "changedNotSent",
      "viewOrChange",
      "answersSaved",
      "answersSent",
      "submitted",
      "recordsLead",
      "noRecords",
      "err_invalid_credentials",
      "err_consent_required",
      "err_empty_description",
      "err_not_confirmed",
      "err_report_already_attached",
      "err_report_not_submitted",
      "err_already_reviewed",
      "filesTitle",
      "filesLead",
      "filesAtOnce",
      "filesLink",
      "filesAdd",
      "filesAdding",
      "filesSaved",
      "removeFile",
      "removeFileAsk",
      "howKeptTitle",
      "howKeptSaved",
      "howKeptLink",
      "howKeptPaid",
      "howKeptDoctors",
      "howKeptYou",
      "err_invalid_document",
      "err_document_too_large",
      "err_too_many_files",
      "err_files_full",
    ] as const;
    expect(keys.filter((key) => jargon.test(APP_COPY[key].en))).toEqual([]);
  });

  it("keeps the clinical wording on a doctor's record card and plain words on a patient's", () => {
    const doctor = {
      assessment: "Doctor's assessment",
      followUp: "Follow-up",
      frequency: "Frequency",
      duration: "Duration",
      registrationNumber: "Registration number",
    } as const;
    for (const [key, wording] of Object.entries(doctor)) {
      expect(recordLabel("doctor", "en", key as keyof typeof doctor)).toBe(wording);
      expect(recordLabel("patient", "en", key as keyof typeof doctor)).toBe(
        APP_COPY[key as keyof typeof doctor].en,
      );
    }
    // Everything else reads the same for both.
    expect(recordLabel("doctor", "en", "prescription")).toBe(APP_COPY.prescription.en);
    expect(recordLabel("patient", "ur", "frequency")).toBe(APP_COPY.frequency.ur);
  });

  it("labels the date a patient started or saved something, in the language's own way", () => {
    expect(APP_COPY.startedOn.ur).toMatch(/:$/);
    expect(APP_COPY.startedOn.ps).toMatch(/:$/);
    expect(APP_COPY.savedOn.ur).toMatch(/:$/);
    expect(APP_COPY.savedOn.ps).toMatch(/:$/);
  });
});
