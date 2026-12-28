import { describe, expect, it } from "vitest";
import {
  buildExtractionUserMessage,
  systemPromptFor,
  type ExtractionRequest,
} from "../index";

const SLOTS = [
  { key: "chief_complaint", kind: "text" },
  { key: "onset", kind: "text" },
  { key: "severity", kind: "scale" },
] as ExtractionRequest["allowedSlots"];

const request = (
  questionId: string,
  slot: string,
  utterance: string,
  alreadyProvided: ExtractionRequest["alreadyProvided"] = [],
): ExtractionRequest => ({
  utterance,
  locale: "en",
  templateId: "general",
  question: { id: questionId, slot: slot as never, kind: "text", text: "A question?" },
  allowedSlots: SLOTS,
  alreadyProvided,
});

describe("reading the answer to one question", () => {
  it("tells the model what each line is for, and to use another line when that fits", () => {
    const base = request("general.onset", "onset", "two days");
    const message = JSON.parse(
      buildExtractionUserMessage({
        ...base,
        allowedSlots: [{ key: "onset", kind: "text", asks: "When did it start?" }],
      }),
    ) as { allowed_slots: { key: string; asks: string }[] };
    expect(message.allowed_slots[0]).toMatchObject({
      key: "onset",
      asks: "When did it start?",
    });
    expect(systemPromptFor(base)).toMatch(/another allowed slot/i);
    expect(systemPromptFor(base)).toMatch(/never diagnose/i);
  });
});

describe("the English a doctor reads", () => {
  it("gives the meaning of an expression, in the first description and in an answer", () => {
    const answer = request("general.onset", "onset", "x");
    for (const asked of [answer, { ...answer, task: "extract_all" as const }]) {
      const prompt = systemPromptFor(asked);
      expect(prompt).toMatch(/not its separate words/);
      // Each names the heart and means feeling sick.
      for (const words of ["زړه بدېدل", "دل خراب"]) expect(prompt).toContain(words);
    }
  });
});

describe("whether the question was answered", () => {
  it("is asked of the model", () => {
    expect(systemPromptFor(request("general.onset", "onset", "x"))).toContain(
      '"answered":true|false',
    );
  });
});

describe("buildExtractionUserMessage layout (keeps the model's prompt cache useful)", () => {
  it("starts with the part that never changes and ends with the patient's own words", () => {
    const message = buildExtractionUserMessage(
      request("general.onset", "onset", "two days"),
    );
    const order = [
      "task",
      "locale",
      "template",
      "allowed_slots",
      "question",
      "already_provided",
      "patient_utterance",
    ];
    const positions = order.map((key) => message.indexOf(`"${key}"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("is byte-identical up to the current question, whatever that question is", () => {
    const a = buildExtractionUserMessage(request("general.onset", "onset", "two days"));
    const b = buildExtractionUserMessage(
      request("general.severity", "severity", "7", [
        { slot: "onset" as never, value: "two days" },
      ]),
    );
    const cut = a.indexOf('"question"');
    expect(cut).toBeGreaterThan(0);
    expect(b.slice(0, cut)).toBe(a.slice(0, cut));
    // ...and that shared beginning includes the long slot list, which is the point.
    expect(a.slice(0, cut)).toContain('"allowed_slots"');
  });

  it("still carries every field a provider needs", () => {
    const parsed = JSON.parse(
      buildExtractionUserMessage(
        request("general.onset", "onset", "two days", [
          { slot: "chief_complaint" as never, value: "headache" },
        ]),
      ),
    ) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(
      [
        "allowed_slots",
        "already_provided",
        "locale",
        "patient_utterance",
        "question",
        "task",
        "template",
      ].sort(),
    );
    expect(parsed.patient_utterance).toBe("two days");
  });
});
