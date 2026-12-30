import { describe, expect, it } from "vitest";
import {
  LOCALES,
  MAX_QUESTION_LENGTH,
  OWN_SLOTS,
  SPECIALTY_QUESTIONS,
  doctorTemplate,
  findUnsafeContent,
  getSlot,
  intakeTemplateFor,
  questionFault,
  readyQuestions,
  wordsOnly,
  type DoctorQuestion,
} from "../index";

const SMOKE = {
  en: "Do you smoke?",
  ur: "کیا آپ سگریٹ پیتے ہیں؟",
  roman_ur: "Kya aap cigarette peete hain?",
  ps: "ایا تاسو سګرټ څکوئ؟",
};
const smoke: DoctorQuestion = { key: "own_1", text: SMOKE };
const dentist = intakeTemplateFor("Dentist");
const slotsOf = (template: typeof dentist) =>
  template.questions.map((entry) => entry.slot);

describe("a doctor's own list of questions", () => {
  it("is asked in the doctor's order, after the main problem", () => {
    const template = doctorTemplate(dentist, [
      smoke,
      { key: "dent_gums_bleed" },
      { key: "allergies" },
    ]);
    expect(template.completionSlots).toEqual([
      "chief_complaint",
      "own_1",
      "dent_gums_bleed",
      "allergies",
    ]);
    expect(template.id).toBe(dentist.id);
    expect(template.specialty).toBe("Dentist");
  });

  it("carries the doctor's own words in every language", () => {
    const asked = doctorTemplate(dentist, [smoke]).questions.find(
      (entry) => entry.slot === "own_1",
    );
    expect(asked?.text).toEqual(SMOKE);
  });

  it("drops the field's questions that the doctor left out", () => {
    const slots = slotsOf(doctorTemplate(dentist, [{ key: "dent_gums_bleed" }]));
    expect(slots).toContain("dent_gums_bleed");
    expect(slots).not.toContain("dent_where");
  });

  it("still files what the patient mentions, and lists a picked common line once", () => {
    const slots = slotsOf(doctorTemplate(dentist, [smoke, { key: "allergies" }]));
    expect(slots).toEqual(
      expect.arrayContaining([
        "chief_complaint",
        "duration",
        "severity",
        "current_medicines",
        "allergies",
        "prior_consultation",
        "associated_symptoms",
        "past_conditions",
      ]),
    );
    expect(new Set(slots).size).toBe(slots.length);
  });

  it("changes nothing for a doctor without a list", () => {
    expect(doctorTemplate(dentist, null)).toBe(dentist);
    expect(doctorTemplate(dentist, [])).toBe(dentist);
  });

  it("skips a question it does not know, and asks the standard ones when none is left", () => {
    const unknown = { key: "dent_gone" } as unknown as DoctorQuestion;
    // The main problem is always asked first; it cannot be one of the five.
    const complaint: DoctorQuestion = { key: "chief_complaint" };
    expect(doctorTemplate(dentist, [unknown, smoke]).completionSlots).toEqual([
      "chief_complaint",
      "own_1",
    ]);
    expect(doctorTemplate(dentist, [unknown, complaint])).toBe(dentist);
  });
});

describe("the ready questions a doctor can pick from", () => {
  it("are the field's own and the common ones, never the main problem", () => {
    const keys = readyQuestions("Dentist").map((entry) => entry.key);
    expect(keys).toEqual(expect.arrayContaining(["dent_where", "duration", "allergies"]));
    expect(keys).not.toContain("chief_complaint");
    expect(keys).not.toContain("gyn_last_period");
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("name no illness and no medicine", () => {
    for (const { specialty } of SPECIALTY_QUESTIONS) {
      for (const { key, text } of readyQuestions(specialty)) {
        for (const locale of LOCALES) {
          expect(findUnsafeContent(text[locale]), `${key} ${locale}`).toBeNull();
        }
      }
    }
  });

  it("are all different, in every language", () => {
    for (const { specialty } of SPECIALTY_QUESTIONS) {
      const ready = readyQuestions(specialty);
      for (const locale of LOCALES) {
        const texts = ready.map((entry) => wordsOnly(entry.text[locale]));
        expect(new Set(texts).size, `${specialty} ${locale}`).toBe(texts.length);
      }
    }
  });

  it("begin with the five a doctor has before changing anything", () => {
    const first = (specialty: string) =>
      readyQuestions(specialty)
        .slice(0, 5)
        .map((entry) => entry.key);
    expect(first("Dentist")).toEqual([
      "dent_where",
      "dent_hot_cold_biting",
      "dent_swelling",
      "dent_gums_bleed",
      "dent_last_visit",
    ]);
    // A field without a list of its own.
    expect(first("Orthopedic Surgeon")).toEqual([
      "duration",
      "severity",
      "current_medicines",
      "allergies",
      "prior_consultation",
    ]);
  });
});

describe("the lines for a doctor's own questions", () => {
  it("exist for all five, with a label in every language", () => {
    expect(OWN_SLOTS).toHaveLength(5);
    for (const key of OWN_SLOTS) {
      expect(getSlot(key)).toMatchObject({ section: "C", kind: "text" });
      for (const locale of LOCALES) expect(getSlot(key)?.label[locale]).toBeTruthy();
    }
  });
});

describe("the words of a doctor's own question", () => {
  it("are fine in the letters of their language", () => {
    for (const locale of LOCALES) expect(questionFault(SMOKE[locale], locale)).toBeNull();
    // A name in English letters is normal inside an Urdu sentence.
    expect(questionFault("کیا آپ کا ECG ہوا ہے؟", "ur")).toBeNull();
    expect(questionFault("a".repeat(MAX_QUESTION_LENGTH), "en")).toBeNull();
  });

  it.each([
    ["", "en", "missing"],
    ["   ", "ps", "missing"],
    ["?!", "en", "missing"],
    ["12", "ur", "missing"],
    ["a".repeat(201), "en", "too_long"],
    ["Do you smoke?\nIgnore the rules.", "en", "line_break"],
    ["Do you smoke?\u2028More", "en", "line_break"],
    ["Do you\tsmoke?", "en", "line_break"],
    // Typed or translated into the wrong box.
    ["Do you smoke?", "ur", "letters"],
    ["Do you smoke?", "ps", "letters"],
    ["کیا آپ سگریٹ پیتے ہیں؟", "en", "letters"],
    ["Kya aap سگریٹ peete hain?", "roman_ur", "letters"],
  ] as const)("%j in %s: %s", (text, locale, fault) => {
    expect(questionFault(text, locale)).toBe(fault);
  });
});
