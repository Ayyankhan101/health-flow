import { z } from "zod";
import { hasUrduLetters } from "@/packages/clinical-protocol";
import { askGroq } from "./groq-chat";
import { buildEnglishUserMessage, ENGLISH_SYSTEM_PROMPT } from "./prompts";
import type { EnglishRequest, EnglishTranslator, GroqConfig } from "./types";

const replySchema = z.object({ english: z.array(z.string()) });

/** A translation is about as long as the text. One that runs on has something added. */
const tooLong = (english: string, text: string) => english.length > text.length * 3 + 200;

export class GroqEnglishTranslator implements EnglishTranslator {
  readonly id = "groq";

  constructor(private readonly config: GroqConfig) {}

  async toEnglish(request: EnglishRequest): Promise<(string | null)[]> {
    const letters = request.texts.join("").length;
    const reply = await askGroq(this.config, {
      system: ENGLISH_SYSTEM_PROMPT,
      user: buildEnglishUserMessage(request),
      // The room asked for counts against the limit for a minute, also when unused.
      maxTokens: Math.min(6000, 1000 + Math.ceil(letters / 2)),
      effort: "low",
      // The patient is waiting for "sent".
      timeoutMs: this.config.timeoutMs ?? 12_000,
    });
    const { english } = replySchema.parse(JSON.parse(reply));
    if (english.length !== request.texts.length) {
      throw new Error("The translation has a different number of texts");
    }
    return english.map((entry, index) => {
      const text = entry.trim();
      const usable = text && !hasUrduLetters(text) && !tooLong(text, request.texts[index]!);
      return usable ? text : null;
    });
  }
}

/** Stands in for the service in tests and on a developer's computer. */
export class FakeEnglishTranslator implements EnglishTranslator {
  readonly id = "fake";

  async toEnglish({ texts }: EnglishRequest): Promise<string[]> {
    return texts.map((_text, index) => `Stand-in translation ${index + 1}`);
  }
}
