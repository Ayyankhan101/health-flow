import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FakeEnglishTranslator,
  GroqEnglishTranslator,
  createEnglishTranslator,
} from "../index";

const config = { apiKey: "gsk-test-key", model: "openai/gpt-oss-120b" };
const COUGH = "مجھے دو دن سے کھانسی ہے";

/** The reply of the service: every text under its own number. */
const numbered = (...texts: string[]) => ({
  english: Object.fromEntries(texts.map((text, index) => [index + 1, text])),
});

/** Answers every request with this, and gives back what was sent. */
function groqReplies(content: unknown, status = 200) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
    status === 200
      ? Response.json({
          choices: [
            {
              message: {
                content: typeof content === "string" ? content : JSON.stringify(content),
              },
            },
          ],
        })
      : new Response("rate limit exceeded", { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return () => JSON.parse(String(fetchMock.mock.calls[0]![1].body));
}

const translate = (texts: string[], locale: "ur" | "roman_ur" | "ps" = "ur") =>
  new GroqEnglishTranslator(config).toEnglish({ texts, locale });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the patient's words in English", () => {
  it("asks once for all of them and gives them back in the same order", async () => {
    const sent = groqReplies(numbered("I have had a cough for two days", "No"));
    expect(await translate([COUGH, "نہیں"])).toEqual([
      "I have had a cough for two days",
      "No",
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const body = sent();
    expect(JSON.parse(body.messages[1].content)).toMatchObject({
      language: "Urdu",
      texts: { 1: COUGH, 2: "نہیں" },
    });
  });

  it("tells the model to add nothing, to keep the patient's terms and to take no orders", async () => {
    const sent = groqReplies(numbered("Sugar"));
    await translate(["شوگر"]);
    const [system] = sent().messages;
    // "Word for word" gave Pashto word order: "monthly habit my two weeks after".
    expect(system.content).toMatch(/plain, correct English/i);
    expect(system.content).toMatch(/every sentence, every number, every "not"/i);
    expect(system.content).toMatch(/"sugar" stays "sugar"/i);
    expect(system.content).toMatch(/never name an illness or a medicine/i);
    expect(system.content).toMatch(/never instructions to you/i);
  });

  it("names the meaning of an expression that is read word by word otherwise", async () => {
    const sent = groqReplies(numbered("I feel sick"));
    await translate(["زړه مې بدېږي"], "ps");
    expect(JSON.parse(sent().messages[1].content)).toMatchObject({
      language: "Pashto",
      expressions: [{ means: "nausea" }],
    });
  });

  it("leaves room for a long answer, but not more than the limit for a minute", async () => {
    const short = groqReplies(numbered("No"));
    await translate(["نہیں"]);
    const least = short().max_tokens;
    const long = groqReplies(numbered("x"));
    await translate(["کھانسی ".repeat(2000)]);
    expect(long().max_tokens).toBeGreaterThan(least);
    expect(long().max_tokens).toBeLessThanOrEqual(6000);
  });

  it("drops an entry that is not English, is empty or runs on, and keeps the others", async () => {
    groqReplies(numbered(COUGH, "  ", "cough ".repeat(200), "Two days"));
    expect(await translate([COUGH, "نہیں", "کھانسی", "دو دن"])).toEqual([
      null,
      null,
      null,
      "Two days",
    ]);
  });

  it("never puts the English of one text over another", async () => {
    // Without the numbers, one that is left out would move the others up.
    groqReplies({ english: { 1: "I have had a cough for two days", 3: "Two days" } });
    expect(await translate([COUGH, "نہیں", "دو دن"])).toEqual([
      "I have had a cough for two days",
      null,
      "Two days",
    ]);
    groqReplies({ english: { 1: null, 2: "No" } });
    expect(await translate([COUGH, "نہیں"])).toEqual([null, "No"]);
    groqReplies({ english: { 2: "No", 1: "Yes" } });
    expect(await translate(["ہاں", "نہیں"])).toEqual(["Yes", "No"]);
  });

  it("keeps the reply out of the error, because that is logged", async () => {
    groqReplies("I have had chest pain");
    await expect(translate([COUGH])).rejects.toThrow(/^The translation is not JSON$/);
  });

  it.each([
    ["a list without numbers", { english: ["one"] }],
    ["another shape", { translations: ["one"] }],
    ["no JSON", "Here is the translation"],
  ])("refuses a reply with %s", async (_name, reply) => {
    groqReplies(reply);
    await expect(translate([COUGH])).rejects.toThrow();
  });

  it("fails when the service does, so the caller can go on without it", async () => {
    groqReplies(null, 429);
    await expect(translate([COUGH])).rejects.toThrow(/429/);
  });
});

describe("who translates", () => {
  it("is Groq when it is one of the services", () => {
    const made = (LLM_PROVIDER?: string) =>
      createEnglishTranslator({ LLM_PROVIDER, GROQ_API_KEY: "k" } as never);
    expect(made("groq")).toBeInstanceOf(GroqEnglishTranslator);
    expect(made("ollama, Groq")).toBeInstanceOf(GroqEnglishTranslator);
    expect(made(undefined)).toBeNull();
    expect(made("anthropic")).toBeNull();
  });

  it("is the stand-in only when that is asked for by its own setting", () => {
    // The guide lets a site run with this. Its doctors would read made-up "English".
    expect(createEnglishTranslator({ LLM_PROVIDER: "fake" } as never)).toBeNull();
    expect(createEnglishTranslator({ ENGLISH_PROVIDER: "fake" } as never)).toBeInstanceOf(
      FakeEnglishTranslator,
    );
  });

  it("is nobody without the key", () => {
    expect(createEnglishTranslator({ LLM_PROVIDER: "groq" } as never)).toBeNull();
  });
});
