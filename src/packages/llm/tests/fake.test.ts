import { describe, expect, it } from "vitest";
import type { ExtractionRequest } from "../index";
import { FakeLlmProvider } from "../index";

function request(overrides: Partial<ExtractionRequest> = {}): ExtractionRequest {
  return {
    utterance: "three days ago",
    locale: "en",
    templateId: "general",
    question: {
      id: "general.onset",
      slot: "onset",
      kind: "text",
      text: "When did this problem start?",
    },
    allowedSlots: [{ key: "onset", kind: "text" }],
    alreadyProvided: [],
    ...overrides,
  };
}

describe("fake LLM provider", () => {
  const provider = new FakeLlmProvider();

  it("returns the utterance as the value and as its own quote", async () => {
    const result = await provider.extract(request());
    expect(result.intent).toBe("answer");
    expect(result.updates[0]).toMatchObject({
      slot: "onset",
      value: "three days ago",
      quote: "three days ago",
    });
  });

  it("extracts a number for a scale question", async () => {
    const result = await provider.extract(
      request({
        utterance: "about 7 out of 10",
        question: { id: "general.severity", slot: "severity", kind: "scale", text: "Severity?" },
        allowedSlots: [{ key: "severity", kind: "scale" }],
      }),
    );
    expect(result.updates[0]).toMatchObject({ slot: "severity", value: 7 });
  });

  it("maps a yes or no answer to the choice value", async () => {
    const yes = await provider.extract(
      request({
        utterance: "haan",
        question: {
          id: "general.has_pain",
          slot: "has_pain",
          kind: "boolean",
          text: "Is there any pain?",
          choices: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ],
        },
        allowedSlots: [{ key: "has_pain", kind: "boolean" }],
      }),
    );
    expect(yes.updates[0]?.value).toBe("yes");
  });

  it("splits a list answer into items", async () => {
    const result = await provider.extract(
      request({
        utterance: "fever, vomiting and dizziness",
        question: {
          id: "general.associated_symptoms",
          slot: "associated_symptoms",
          kind: "list",
          text: "Other symptoms?",
        },
        allowedSlots: [{ key: "associated_symptoms", kind: "list" }],
      }),
    );
    expect(result.updates[0]?.value).toEqual(["fever", "vomiting", "dizziness"]);
  });

  it("understands skip and stop intents in several languages", async () => {
    expect((await provider.extract(request({ utterance: "I don't know" }))).intent).toBe("skip");
    expect((await provider.extract(request({ utterance: "nahi pata" }))).intent).toBe("skip");
    expect((await provider.extract(request({ utterance: "stop" }))).intent).toBe("stop");
    expect((await provider.extract(request({ utterance: "بس" }))).intent).toBe("stop");
  });

  it("returns no updates for an empty utterance", async () => {
    const result = await provider.extract(request({ utterance: "   " }));
    expect(result.intent).toBe("skip");
    expect(result.updates).toHaveLength(0);
  });

  it("always quotes a real substring of the utterance", async () => {
    const utterance = "I have had this for roughly three days now";
    const result = await provider.extract(request({ utterance }));
    for (const update of result.updates) {
      expect(utterance).toContain(update.quote);
    }
  });
});
