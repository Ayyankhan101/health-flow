import { z } from "zod";
import { LOCALES, questionFault, type Locale } from "@/packages/clinical-protocol";
import { askGroq, parseTranslation } from "./groq-chat";
import { buildQuestionUserMessage, QUESTION_SYSTEM_PROMPT } from "./prompts";
import type {
  GroqConfig,
  QuestionRequest,
  QuestionTranslator,
  TranslatedQuestion,
} from "./types";

const replySchema = z.object({
  en: z.string(),
  ur: z.string(),
  roman_ur: z.string(),
  ps: z.string(),
  // Has to be there: without it nobody has looked for an illness.
  names: z.string().nullable(),
});

export class GroqQuestionTranslator implements QuestionTranslator {
  readonly id = "groq";

  constructor(private readonly config: GroqConfig) {}

  async translate({ text, from }: QuestionRequest): Promise<TranslatedQuestion> {
    const reply = await askGroq(this.config, {
      system: QUESTION_SYSTEM_PROMPT,
      user: buildQuestionUserMessage({ text, from }),
      maxTokens: 2000,
      effort: "low",
      timeoutMs: this.config.timeoutMs ?? 20_000,
    });
    const { names, ...said } = replySchema.parse(parseTranslation(reply));
    const all: Record<Locale, string> = { ...said, [from]: text };
    for (const locale of LOCALES) {
      if (locale === from) continue;
      all[locale] = all[locale].replace(/\s+/g, " ").trim();
      const fault = questionFault(all[locale], locale);
      if (fault) throw new Error(`The translation into ${locale} is no use: ${fault}`);
    }
    const named = names?.trim() ?? "";
    return { text: all, names: /^(|null|none)$/i.test(named) ? null : named };
  }
}

/** Stands in for the service in tests and on a developer's computer. */
export class FakeQuestionTranslator implements QuestionTranslator {
  readonly id = "fake";

  async translate({ text, from }: QuestionRequest): Promise<TranslatedQuestion> {
    // The length keeps the stand-ins for two questions apart.
    const mark = text.length;
    return {
      text: {
        en: `Stand-in question ${mark}?`,
        ur: `آزمائشی سوال ${mark}؟`,
        roman_ur: `Azmaishi sawal ${mark}?`,
        ps: `ازمېښتي پوښتنه ${mark}؟`,
        [from]: text,
      },
      names: null,
    };
  }
}
