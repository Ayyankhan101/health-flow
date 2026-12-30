import { z } from "zod";
import { hasUrduLetters } from "@/packages/clinical-protocol";
import { askGroq } from "./groq-chat";
import { buildEnglishUserMessage, ENGLISH_SYSTEM_PROMPT } from "./prompts";
import type { EnglishRequest, EnglishTranslator, GroqConfig } from "./types";

const replySchema = z.object({ english: z.record(z.string(), z.string().nullable()) });

/** The message of `JSON.parse` quotes the text, which is about a patient's health. */
function parseReply(reply: string): unknown {
  try {
    return JSON.parse(reply);
  } catch {
    throw new Error("The translation is not JSON");
  }
}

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
    const { english } = replySchema.parse(parseReply(reply));
    return request.texts.map((original, index) => {
      const text = english[index + 1]?.trim();
      return text && !hasUrduLetters(text) && !tooLong(text, original) ? text : null;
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
