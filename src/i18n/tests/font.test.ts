/** Every letter of our own Urdu and Pashto texts is in the small font file. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_COPY } from "@/i18n/app";
import {
  EMERGENCY_COPY,
  NO_DIAGNOSIS_REPLY,
  REPORT_DISCLAIMER,
  SPECIALTY_QUESTIONS,
  URGENT_COPY,
  allTemplates,
} from "@/packages/clinical-protocol";

const css = readFileSync("src/app/globals.css", "utf8");
const range =
  /noto-naskh-urdu-pashto\.woff2\)[^}]*unicode-range:([^;}]+)/.exec(css)?.[1] ?? "";
const parts = range.split(",").map((part) => {
  const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-");
  return [parseInt(from!, 16), parseInt(to!, 16)] as const;
});
const inFile = (letter: string) =>
  parts.some(
    ([from, to]) => letter.codePointAt(0)! >= from && letter.codePointAt(0)! <= to,
  );

describe("the small Urdu and Pashto font", () => {
  it("has every letter of the app's own texts", () => {
    const texts = JSON.stringify([
      APP_COPY,
      allTemplates(),
      SPECIALTY_QUESTIONS,
      EMERGENCY_COPY,
      URGENT_COPY,
      NO_DIAGNOSIS_REPLY,
      REPORT_DISCLAIMER,
    ]);
    const letters = new Set(texts.match(/[\u0600-\u06ff\u0750-\u077f]/g));
    expect(letters.size).toBeGreaterThan(60);
    expect([...letters].filter((letter) => !inFile(letter))).toEqual([]);
  });

  it("has the whole alphabets, for what patients and doctors write", () => {
    const urdu = "ءآأؤئابپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھۂۃیےۓ۰۱۲۳۴۵۶۷۸۹۔،؛؟";
    const pashto = "ټځڅډړږښګڼېۍئيكى";
    expect([...`${urdu}${pashto}`].filter((letter) => !inFile(letter))).toEqual([]);
  });
});
