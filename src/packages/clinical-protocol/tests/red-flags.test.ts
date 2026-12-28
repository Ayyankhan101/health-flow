import { describe, expect, it } from "vitest";
import { RED_FLAG_RULES, emergencyRuleCount, evaluateRedFlags } from "../index";

describe("red flag rules", () => {
  it("keeps the emergency rule set pinned until a reviewed version replaces it", () => {
    expect(emergencyRuleCount()).toBe(8);
    expect(RED_FLAG_RULES.map((rule) => rule.id)).toEqual([
      "chest_pain",
      "breathless_at_rest",
      "severe_bleeding",
      "stroke_signs",
      "worst_headache",
      "suicidal_ideation",
      "seizure",
      "pregnancy_bleeding",
      "high_fever",
      "persistent_vomiting",
    ]);
  });

  it("escalates chest pain in English", () => {
    const rule = evaluateRedFlags("I have chest pain since this morning", "en");
    expect(rule?.id).toBe("chest_pain");
    expect(rule?.severity).toBe("emergency");
  });

  it("escalates Urdu and Roman Urdu phrasings", () => {
    expect(evaluateRedFlags("مجھے سینے میں درد ہو رہا ہے", "ur")?.id).toBe("chest_pain");
    expect(evaluateRedFlags("Seene mein dard ho raha hai", "roman_ur")?.id).toBe("chest_pain");
  });

  it("ignores a negated symptom", () => {
    expect(evaluateRedFlags("I have no chest pain", "en")).toBeNull();
    expect(evaluateRedFlags("mujhe seene mein dard nahi hai", "roman_ur")).toBeNull();
  });

  it("still escalates when the negation belongs to another symptom", () => {
    expect(evaluateRedFlags("No fever, but I cannot breathe", "en")?.id).toBe("breathless_at_rest");
  });

  it("still escalates when the negation is on another line", () => {
    expect(evaluateRedFlags("No fever\nchest pain on the stairs", "en")?.id).toBe(
      "chest_pain",
    );
    expect(evaluateRedFlags("نہیں\nسینے میں درد", "ur")?.id).toBe("chest_pain");
    expect(evaluateRedFlags("سینے میں درد\nنہیں", "ur")?.id).toBe("chest_pain");
  });

  it("still escalates when a line break falls inside the words", () => {
    expect(evaluateRedFlags("Since morning I have chest\npain", "en")?.id).toBe(
      "chest_pain",
    );
    expect(evaluateRedFlags("سینے میں\nدرد ہے", "ur")?.id).toBe("chest_pain");
  });

  it("escalates self-harm language in Roman Urdu and Pashto", () => {
    expect(evaluateRedFlags("mujhe khudkushi ke khayal aate hain", "roman_ur")?.id).toBe(
      "suicidal_ideation",
    );
    expect(evaluateRedFlags("زه ځان وژنه فکر کوم", "ps")?.id).toBe("suicidal_ideation");
  });

  it("routes urgent problems as urgent rather than emergency", () => {
    expect(evaluateRedFlags("tez bukhar hai kal se", "roman_ur")?.severity).toBe("urgent");
  });

  it("prefers an emergency rule when both emergency and urgent match", () => {
    const rule = evaluateRedFlags("tez bukhar aur seene mein dard", "roman_ur");
    expect(rule?.id).toBe("chest_pain");
  });

  it("does not match a keyword that only exists in another language", () => {
    expect(evaluateRedFlags("seene mein dard", "en")).toBeNull();
  });
});
