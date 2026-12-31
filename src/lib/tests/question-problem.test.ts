import { describe, expect, it } from "vitest";
import { questionProblem, textProblem } from "../question-problem";

const SMOKE = {
  en: "Do you smoke?",
  ur: "کیا آپ سگریٹ پیتے ہیں؟",
  roman_ur: "Kya aap cigarette peete hain?",
  ps: "ایا تاسو سګرټ څکوئ؟",
};

describe("what is wrong with a doctor's question", () => {
  it("is nothing when all four languages are there", () => {
    expect(questionProblem(SMOKE)).toBeNull();
  });

  it("names the first language that is not right, and why", () => {
    const { ps: _, ...three } = SMOKE;
    expect(questionProblem(three)).toEqual({
      locale: "ps",
      code: "question_language_missing",
    });
    expect(questionProblem({ ...SMOKE, ur: SMOKE.en })).toEqual({
      locale: "ur",
      code: "question_wrong_letters",
    });
    expect(questionProblem({ ...SMOKE, roman_ur: "Kya aap insulin lete hain?" })).toEqual(
      {
        locale: "roman_ur",
        code: "question_names_illness",
      },
    );
  });

  it("refuses an illness that is named in one language only, whichever it is", () => {
    const named = {
      en: "Do you have diabetes?",
      ur: "کیا آپ کو شوگر ہے؟",
      roman_ur: "Kya aap ko sugar hai?",
      ps: "ایا تاسو د شکرې ناروغي لرئ؟",
    };
    for (const locale of ["en", "ur", "roman_ur", "ps"] as const) {
      expect(questionProblem({ ...SMOKE, [locale]: named[locale] })).toEqual({
        locale,
        code: "question_names_illness",
      });
    }
  });

  it("reads anything but a text as missing", () => {
    for (const value of [undefined, null, 5, ["a"], { a: 1 }]) {
      expect(textProblem(value, "en")).toBe("question_language_missing");
    }
    expect(textProblem("a".repeat(201), "en")).toBe("question_too_long");
    expect(textProblem("Smoke?\nTea?", "en")).toBe("question_line_break");
  });
});
