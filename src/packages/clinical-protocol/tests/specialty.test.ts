import { describe, expect, it } from "vitest";
import {
  LOCALES,
  SPECIALTY_QUESTIONS,
  SPECIALTY_REVIEW,
  getSlot,
  getTemplate,
  intakeTemplateFor,
} from "../index";

const COMMON = [
  "chief_complaint",
  "duration",
  "severity",
  "current_medicines",
  "allergies",
  "prior_consultation",
];

describe("questions by doctor's field", () => {
  it("asks for the main problem, then exactly five for the field", () => {
    for (const set of SPECIALTY_QUESTIONS) {
      const template = intakeTemplateFor(set.specialty);
      const own = set.questions.filter((entry) => !entry.retired);
      expect(own, set.specialty).toHaveLength(5);
      expect(template.specialty).toBe(set.specialty);
      expect(template.completionSlots).toEqual([
        "chief_complaint",
        ...own.map((entry) => entry.key),
      ]);
    }
  });

  it("still knows the common questions, so what the patient mentions is filed", () => {
    for (const set of SPECIALTY_QUESTIONS) {
      const slots = intakeTemplateFor(set.specialty).questions.map((entry) => entry.slot);
      expect(slots, set.specialty).toEqual(expect.arrayContaining(COMMON));
    }
  });

  it("asks a gynecologist's patient something a cardiologist's is not asked", () => {
    const gynecologist = intakeTemplateFor("Gynecologist").completionSlots;
    const cardiologist = intakeTemplateFor("Cardiologist").completionSlots;
    expect(gynecologist).toContain("gyn_last_period");
    expect(cardiologist).not.toContain("gyn_last_period");
  });

  it("labels each answer with the question that was asked, in every language", () => {
    for (const set of SPECIALTY_QUESTIONS) {
      for (const question of set.questions) {
        const slot = getSlot(question.key);
        for (const locale of LOCALES) {
          expect(slot?.label[locale], `${question.key} ${locale}`).toBe(
            question.text[locale],
          );
        }
      }
    }
  });

  it("still reads other symptoms and past illness when the patient mentions them", () => {
    for (const set of SPECIALTY_QUESTIONS) {
      const slots = intakeTemplateFor(set.specialty).questions.map((entry) => entry.slot);
      expect(slots).toContain("associated_symptoms");
      expect(slots).toContain("past_conditions");
    }
  });

  it("asks only the common questions for a field without a list", () => {
    const template = intakeTemplateFor("Orthopedic Surgeon");
    expect(template.completionSlots).toEqual(COMMON);
    expect(template.specialty).toBeUndefined();
    expect(intakeTemplateFor(null)).toBe(template);
  });

  it("knows the two names older demo doctors were stored with", () => {
    expect(intakeTemplateFor("Cardiology").specialty).toBe("Cardiologist");
    expect(intakeTemplateFor("Dermatology").specialty).toBe("Dermatologist");
  });

  it("keeps the template that existing drafts and reports were made with", () => {
    expect(getTemplate("intake")?.completionSlots).toEqual([
      "chief_complaint",
      "duration",
      "severity",
      "current_medicines",
      "allergies",
    ]);
  });

  it("never gives two questions the same key", () => {
    const keys = SPECIALTY_QUESTIONS.flatMap((set) =>
      set.questions.map((entry) => entry.key),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("calls a list checked only with a doctor's name, a date and the languages", () => {
    for (const set of SPECIALTY_QUESTIONS) {
      const review = SPECIALTY_REVIEW[set.specialty];
      const parts = [review.reviewedBy, review.reviewedAt, review.reviewedLocales.length];
      expect([0, 3], set.specialty).toContain(parts.filter(Boolean).length);
    }
  });
});
