import { describe, expect, it } from "vitest";
import {
  LOCALES,
  RED_FLAG_RULES,
  emergencyRuleCount,
  evaluateRedFlags,
  evaluateRedFlagsAnyLanguage,
} from "../index";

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
    expect(evaluateRedFlags("Seene mein dard ho raha hai", "roman_ur")?.id).toBe(
      "chest_pain",
    );
  });

  it("ignores a negated symptom", () => {
    expect(evaluateRedFlags("I have no chest pain", "en")).toBeNull();
    expect(evaluateRedFlags("mujhe seene mein dard nahi hai", "roman_ur")).toBeNull();
  });

  it("ignores a symptom negated in Urdu or Pashto", () => {
    expect(evaluateRedFlags("مجھے سینے میں درد نہیں ہے", "ur")).toBeNull();
    expect(evaluateRedFlags("نہ سینے میں درد ہے نہ بخار", "ur")).toBeNull();
    expect(evaluateRedFlags("سینے میں درد بالکل نہیں ہے", "ur")).toBeNull();
    expect(evaluateRedFlags("په سینه کې درد نه لرم", "ps")).toBeNull();
    expect(evaluateRedFlags("په سینه کې درد نشته", "ps")).toBeNull();
  });

  it.each([
    ["one month, before it", "ایک مہینہ سے سینے میں درد ہے", "ur"],
    ["bathing, before it", "نہانے کے بعد سینے میں درد ہوتا ہے", "ur"],
    ["daily, after it", "سینے میں درد روزانہ ہوتا ہے", "ur"],
    ["nine days, before it", "نهه ورځې کېږي چې په سینه کې درد لرم", "ps"],
    ["prayer, cut short after it", "seene mein dard hota hai namaz ke waqt", "roman_ur"],
  ] as const)("does not read a no inside another word: %s", (_word, text, locale) => {
    expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
  });

  it.each([
    ["cannot sleep", "seene mein dard hai mai nahi so sakta", "roman_ur"],
    ["did not sleep today", "seene mein dard hai aaj nahi soya", "roman_ur"],
    ["no sleep", "په سینه کې درد لرم خوب نشته", "ps"],
  ] as const)(
    "does not reach for a no further behind the symptom: %s",
    (_, text, locale) => {
      expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
    },
  );

  it("still escalates when the negation belongs to another symptom", () => {
    expect(evaluateRedFlags("No fever, but I cannot breathe", "en")?.id).toBe(
      "breathless_at_rest",
    );
  });

  it.each([
    ["Urdu but", "مجھے بخار نہیں ہے لیکن سینے میں درد ہے", "ur"],
    ["Urdu but, second word", "بخار نہیں ہے مگر سینے میں درد ہے", "ur"],
    ["Urdu and", "بخار نہیں ہے اور سینے میں درد ہے", "ur"],
    ["Urdu or, after not knowing", "پتہ نہیں گیس ہے یا سینے میں درد", "ur"],
    ["Urdu question mark", "کیا یہ ٹھیک نہیں؟ سینے میں درد ہے", "ur"],
    ["Pashto but", "تبه نه لرم خو په سینه کې درد لرم", "ps"],
    ["Pashto but, second word", "تبه نه لرم مګر په سینه کې درد لرم", "ps"],
    ["Pashto but, before nine", "تبه نه لرم خو نهه ورځې په سینه کې درد لرم", "ps"],
    ["Pashto and", "تبه نشته او په سینه کې درد لرم", "ps"],
    ["Pashto or, after not knowing", "نه پوهیږم چې ګاز دی یا په سینه کې درد", "ps"],
    ["Roman Urdu but", "bukhar nahi hai lekin seene mein dard hai", "roman_ur"],
  ] as const)(
    "ends the reach of a no where the sentence turns: %s",
    (_, text, locale) => {
      expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
    },
  );

  it.each([
    ["neither nor", "نہ سینے میں درد ہے اور نہ بخار", "ur"],
    ["or inside another word", "کبھی نہیں آیا سینے میں درد", "ur"],
    ["Pashto but, used to stress the no", "په سینه کې درد خو نشته", "ps"],
    ["the same with another no", "په سینه کې درد خو نه لرم", "ps"],
    ["the same with none at all", "په سینه کې درد خو هیڅ نشته", "ps"],
  ] as const)("still ignores a denied symptom: %s", (_, text, locale) => {
    expect(evaluateRedFlags(text, locale)).toBeNull();
  });

  it("does not read a seizure in everyday words that contain one", () => {
    for (const text of [
      "Chalne ke dauran hoti hai",
      "khane ke dauraan",
      "dauraniya do din",
      "It benefits from rest",
    ]) {
      expect(evaluateRedFlagsAnyLanguage(text, "roman_ur"), text).toBeNull();
    }
    for (const text of [
      "kal daura para tha",
      "khane ke dauran daura para",
      "mirgi ka daurah",
      "He had fits last night",
    ]) {
      expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")?.id, text).toBe("seizure");
    }
    expect(evaluateRedFlags("Chalne ke dauran seene mein dard", "roman_ur")?.id).toBe(
      "chest_pain",
    );
  });

  it("raises every warning phrase when it is all that was said", () => {
    const silent = RED_FLAG_RULES.flatMap((rule) =>
      LOCALES.flatMap((locale) =>
        (rule.keywords[locale] ?? []).filter(
          (phrase) => !evaluateRedFlags(phrase, locale),
        ),
      ),
    );
    // Cut in two at the "and". Which pairs of facts are an emergency is for a doctor.
    expect(silent).toEqual(["pregnant and bleeding"]);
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
    expect(evaluateRedFlags("tez bukhar hai kal se", "roman_ur")?.severity).toBe(
      "urgent",
    );
  });

  it("prefers an emergency rule when both emergency and urgent match", () => {
    const rule = evaluateRedFlags("tez bukhar aur seene mein dard", "roman_ur");
    expect(rule?.id).toBe("chest_pain");
  });

  it("does not match a keyword that only exists in another language", () => {
    expect(evaluateRedFlags("seene mein dard", "en")).toBeNull();
  });
});
