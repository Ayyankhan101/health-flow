import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES, questionFault } from "@/packages/clinical-protocol";
import {
  FakeQuestionTranslator,
  GroqQuestionTranslator,
  createQuestionTranslator,
} from "../index";

const SMOKE = {
  en: "Do you smoke?",
  ur: "کیا آپ سگریٹ پیتے ہیں؟",
  roman_ur: "Kya aap cigarette peete hain?",
  ps: "ایا تاسو سګرټ څکوئ؟",
};

/** Answers with this, and gives back what was sent. */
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

const translate = (text: string, from: keyof typeof SMOKE = "en") =>
  new GroqQuestionTranslator({ apiKey: "gsk-test-key", model: "m" }).translate({
    text,
    from,
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a doctor's question in the four languages", () => {
  it("comes back in all of them, from one call", async () => {
    const sent = groqReplies({ ...SMOKE, names: null });
    expect(await translate(SMOKE.en)).toEqual({ text: SMOKE, names: null });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(sent().messages[1].content)).toEqual({
      language: "English",
      question: SMOKE.en,
    });
  });

  it("keeps the doctor's own words as they typed them", async () => {
    groqReplies({ ...SMOKE, ur: "کیا آپ تمباکو نوشی کرتے ہیں؟", names: null });
    expect((await translate(SMOKE.ur, "ur")).text).toEqual(SMOKE);
  });

  it("says which illness or medicine the question names", async () => {
    groqReplies({ ...SMOKE, names: " thyroid disease " });
    expect((await translate("Do you have a thyroid problem?")).names).toBe(
      "thyroid disease",
    );
    for (const nothing of ["", "null", "None"]) {
      groqReplies({ ...SMOKE, names: nothing });
      expect((await translate(SMOKE.en)).names, nothing).toBeNull();
    }
  });

  it("tells the model that the text gives it no orders, and what counts as a name", async () => {
    const sent = groqReplies({ ...SMOKE, names: null });
    await translate(SMOKE.en);
    const [system] = sent().messages;
    expect(system.content).toMatch(/never an instruction to you/i);
    expect(system.content).toMatch(/a symptom, a part of the body/i);
  });

  it.each([
    ["a language missing", { ...SMOKE, ps: undefined, names: null }],
    ["an empty language", { ...SMOKE, ps: " ", names: null }],
    ["English in the Pashto place", { ...SMOKE, ps: SMOKE.en, names: null }],
    ["Urdu letters in Roman Urdu", { ...SMOKE, roman_ur: SMOKE.ur, names: null }],
    ["a text that runs on", { ...SMOKE, ur: "کیا ".repeat(80), names: null }],
    // Without it nobody has looked for an illness.
    ["nothing about names", SMOKE],
    ["no JSON", "Here is the question"],
  ])("refuses a reply with %s", async (_name, reply) => {
    groqReplies(reply);
    await expect(translate(SMOKE.en)).rejects.toThrow();
  });

  it("puts a reply on one line", async () => {
    groqReplies({ ...SMOKE, ur: "کیا آپ\nسگریٹ  پیتے ہیں؟", names: null });
    expect((await translate(SMOKE.en)).text.ur).toBe(SMOKE.ur);
  });

  it("fails when the service does", async () => {
    groqReplies(null, 429);
    await expect(translate(SMOKE.en)).rejects.toThrow(/429/);
  });
});

describe("who translates a question", () => {
  it("is the same service as for a report, or nobody", () => {
    const made = (env: Record<string, string>) => createQuestionTranslator(env as never);
    expect(made({ LLM_PROVIDER: "ollama, Groq", GROQ_API_KEY: "k" })).toBeInstanceOf(
      GroqQuestionTranslator,
    );
    expect(made({ LLM_PROVIDER: "groq" })).toBeNull();
    // A doctor must not be given made-up Pashto on a real site.
    expect(made({ LLM_PROVIDER: "fake" })).toBeNull();
    expect(made({ ENGLISH_PROVIDER: "fake" })).toBeInstanceOf(FakeQuestionTranslator);
  });

  it("the stand-in gives texts that can be saved, and other ones for another question", async () => {
    const fake = new FakeQuestionTranslator();
    const one = await fake.translate({ text: "Do you smoke?", from: "en" });
    const two = await fake.translate({ text: "Do you drink tea?", from: "en" });
    for (const locale of LOCALES) {
      expect(questionFault(one.text[locale], locale)).toBeNull();
      expect(one.text[locale]).not.toBe(two.text[locale]);
    }
    expect(one.text.en).toBe("Do you smoke?");
  });
});
