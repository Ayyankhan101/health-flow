import { describe, expect, it } from "vitest";
import {
  BLOCKED_DIAGNOSES,
  BLOCKED_DRUGS,
  BLOCKED_NAMES,
  LOCALES,
  SPECIALTY_QUESTIONS,
  namesBlocked,
  readyQuestions,
  type Locale,
} from "../index";

describe("the names a question must not use, in each language", () => {
  it("covers every illness and medicine of the English list", () => {
    const covered = new Set(BLOCKED_NAMES.flatMap((row) => row.en));
    const english = [...BLOCKED_DIAGNOSES, ...BLOCKED_DRUGS].filter((term) =>
      /^[a-z ]+$/.test(term),
    );
    // Roman Urdu, for "medicine" and "take the medicine": not a name.
    const notNames = ["duawa", "dawa lein"];
    expect(
      english.filter((term) => !covered.has(term) && !notNames.includes(term)),
    ).toEqual([]);
  });

  it("has a name in Urdu and in Pashto on every row", () => {
    for (const row of BLOCKED_NAMES) {
      expect(row.ur.length, row.en[0]).toBeGreaterThan(0);
      expect(row.ps.length, row.en[0]).toBeGreaterThan(0);
    }
  });

  it("finds each of its own names", () => {
    for (const row of BLOCKED_NAMES) {
      for (const locale of ["ur", "roman_ur", "ps"] as const) {
        for (const name of row[locale]) {
          expect(namesBlocked(`۔ ${name}؟`, locale), `${locale}: ${name}`).toBe(true);
        }
      }
    }
  });

  it.each<[Locale, string]>([
    ["ur", "کیا آپ کو شوگر ہے؟"],
    ["ur", "کیا آپ کو کبھی ٹی۔بی ہوئی ہے؟"],
    ["ur", "کیا گھر میں کسی کو دمے کی بیماری ہے؟"],
    ["ur", "کیا آپ کو دل کا دورہ پڑا ہے؟"],
    ["roman_ur", "Kya aap ko sugar hai?"],
    ["roman_ur", "Kya aap ko kabhi FAALIJ hua?"],
    ["roman_ur", "Kya khaandaan mein kisi ko dil ka daura para?"],
    ["ps", "ایا تاسو د شکرې ناروغي لرئ؟"],
    ["ps", "ایا تاسو کله نری رنځ درلود؟"],
    ["ps", "ایا په کورنۍ کې چا د زړه حمله درلوده؟"],
  ])("refuses in %s: %s", (locale, text) => {
    expect(namesBlocked(text, locale)).toBe(true);
  });

  it("reads one word written with other letters, or with its vowel signs, as the same", () => {
    // Arabic yeh and kaf, as many keyboards type them.
    expect(namesBlocked("كيا آپ كو مليريا ہے؟", "ur")).toBe(true);
    expect(namesBlocked("کیا آپ کو ٹائفائڈ ہوا؟", "ur")).toBe(true);
    expect(namesBlocked("کیا آپ کو یَرقان ہوا؟", "ur")).toBe(true);
    expect(namesBlocked("ایا تاسو ملاريا درلوده؟", "ps")).toBe(true);
    // Pashto typed on an Urdu keyboard.
    expect(namesBlocked("ایا تاسو شوگر لرئ؟", "ps")).toBe(true);
    expect(namesBlocked("ایا تاسو ڈینگي درلوده؟", "ps")).toBe(true);
    expect(namesBlocked("ایا تاسو ٹي بي درلوده؟", "ps")).toBe(true);
  });

  it.each<[Locale, string, string]>([
    ["ur", "کیا آپ کو کوئی صدمہ پہنچا ہے؟", "a shock holds the word for asthma"],
    ["ur", "کیا آپ پر کوئی مقدمہ ہے؟", "so does a court case"],
    ["ur", "کیا آپ چینی زیادہ کھاتے ہیں؟", "sugar that is eaten"],
    ["ur", "کیا آپ کو بخار یا کھانسی ہے؟", "what a patient feels"],
    ["ur", "کیا درد آدھے سر میں ہوتا ہے؟", "where it hurts"],
    ["roman_ur", "Kya sadma pohncha hai?", "a shock"],
    ["roman_ur", "Kya bukhar ya khansi hai?", "what a patient feels"],
    ["roman_ur", "Kya aap bata dengi?", "will give"],
    ["roman_ur", "Jab chalte hain tb dard hota hai?", "then"],
    ["ps", "ایا د تګ پر مهال دمه کوئ؟", "to rest, in Pashto"],
    ["ps", "ایا سترګې مو زېړې شوې دي؟", "yellow eyes"],
    ["ps", "ایا ساه لنډي لرئ؟", "short of breath"],
    ["ps", "ایا تبه یا ټوخی لرئ؟", "what a patient feels"],
  ])("lets pass in %s: %s (%s)", (locale, text) => {
    expect(namesBlocked(text, locale)).toBe(false);
  });

  it("finds nothing in the ready questions", () => {
    for (const { specialty } of SPECIALTY_QUESTIONS) {
      for (const question of readyQuestions(specialty)) {
        for (const locale of LOCALES) {
          const text = question.text[locale];
          expect(namesBlocked(text, locale), `${locale}: ${text}`).toBe(false);
        }
      }
    }
  });
});
