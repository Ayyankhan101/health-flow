import { describe, expect, it } from "vitest";
import {
  LOCALES,
  SECTION_LABELS,
  SECTIONS,
  allSlots,
  allTemplates,
  getSlot,
  isSafePatientMessage,
  type Locale,
} from "../index";

function eachLocale(check: (locale: Locale) => void) {
  for (const locale of LOCALES) check(locale);
}

describe("question bank", () => {
  it("covers every template question and option in all four locales", () => {
    for (const template of allTemplates()) {
      eachLocale((locale) => {
        expect(template.name[locale]?.length ?? 0).toBeGreaterThan(0);
      });

      for (const question of template.questions) {
        eachLocale((locale) => {
          expect(question.text[locale], `${question.id} missing ${locale}`).toBeTruthy();
          if (question.helper) {
            expect(question.helper[locale], `${question.id} helper missing ${locale}`).toBeTruthy();
          }
          for (const choice of question.choices ?? []) {
            expect(choice.label[locale], `${question.id} choice ${choice.value} missing ${locale}`).toBeTruthy();
          }
        });
      }
    }
  });

  it("labels every report section in all four locales", () => {
    for (const section of SECTIONS) {
      eachLocale((locale) => {
        expect(SECTION_LABELS[section][locale]?.length ?? 0).toBeGreaterThan(0);
      });
    }
  });

  it("asks only about slots that exist and are part of the template", () => {
    for (const template of allTemplates()) {
      expect(template.completionSlots.length).toBeGreaterThan(0);
      const templateSlots = new Set(template.questions.map((question) => question.slot));
      for (const slot of template.completionSlots) {
        expect(templateSlots.has(slot), `${template.id} completion slot ${slot} has no question`).toBe(true);
      }
      for (const question of template.questions) {
        expect(getSlot(question.slot), `${question.id} uses unknown slot ${question.slot}`).toBeDefined();
        if (question.askIf) {
          expect(getSlot(question.askIf.slot), `${question.id} branches on unknown slot`).toBeDefined();
        }
      }
    }
  });

  it("never uses one id for two different questions", () => {
    const seen = new Map<string, string>();
    for (const template of allTemplates()) {
      const ids = template.questions.map((question) => question.id);
      expect(new Set(ids).size, template.id).toBe(ids.length);
      for (const question of template.questions) {
        const meaning = JSON.stringify([question.slot, question.text]);
        expect(seen.get(question.id) ?? meaning, question.id).toBe(meaning);
        seen.set(question.id, meaning);
      }
    }
  });

  it("has a label for every slot in every locale", () => {
    for (const slot of allSlots()) {
      eachLocale((locale) => {
        expect(slot.label[locale]?.length ?? 0).toBeGreaterThan(0);
      });
      for (const option of slot.options ?? []) {
        eachLocale((locale) => {
          expect(option.label[locale]?.length ?? 0).toBeGreaterThan(0);
        });
      }
    }
  });

  it("never speaks a diagnosis or a drug name in the bank itself", () => {
    for (const template of allTemplates()) {
      for (const question of template.questions) {
        for (const locale of LOCALES) {
          const text = `${question.text[locale]} ${question.helper?.[locale] ?? ""}`;
          expect(isSafePatientMessage(text), `${question.id} (${locale}) trips the guardrail: ${text}`).toBe(true);
        }
      }
    }
  });
});
