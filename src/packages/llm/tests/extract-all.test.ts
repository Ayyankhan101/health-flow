import { describe, expect, it } from "vitest";
import {
  EXTRACTION_SYSTEM_PROMPT,
  FakeLlmProvider,
  buildExtractionUserMessage,
  systemPromptFor,
  type ExtractionRequest,
} from "../index";

const request = (utterance: string): ExtractionRequest => ({
  task: "extract_all",
  utterance,
  locale: "en",
  templateId: "intake",
  question: {
    id: "general.chief_complaint",
    slot: "chief_complaint",
    kind: "text",
    text: "What is the main problem?",
  },
  allowedSlots: [],
  alreadyProvided: [],
});

const bySlot = async (utterance: string) => {
  const result = await new FakeLlmProvider().extract(request(utterance));
  return Object.fromEntries(result.updates.map((update) => [update.slot, update]));
};

describe("extracting a whole description", () => {
  it("fills every slot the description answers, quoting the patient", async () => {
    const text =
      "I have a headache for 3 days, it is 7/10. I am taking Panadol. No known allergies.";
    const found = await bySlot(text);
    expect(found.duration?.quote).toBe("for 3 days");
    expect(found.severity?.value).toBe(7);
    expect(found.current_medicines?.quote).toBe("I am taking Panadol");
    expect(found.allergies?.quote).toBe("No known allergies");
    for (const update of Object.values(found)) expect(text).toContain(update.quote);
  });

  it("invents nothing that was not said", async () => {
    const found = await bySlot("My stomach hurts.");
    expect(found.duration).toBeUndefined();
    expect(found.severity).toBeUndefined();
    expect(found.current_medicines).toBeUndefined();
    expect(found.allergies).toBeUndefined();
    expect(found.past_conditions).toBeUndefined();
  });

  it("asks the model for every allowed slot, under its own instructions", () => {
    const all = systemPromptFor(request("x"));
    expect(all).not.toBe(EXTRACTION_SYSTEM_PROMPT);
    expect(all).toMatch(/every allowed slot/i);
    expect(all).toMatch(/never diagnose/i);
    expect(all).toMatch(/quote/i);
    expect(systemPromptFor({ ...request("x"), task: undefined })).toBe(
      EXTRACTION_SYSTEM_PROMPT,
    );
    expect(JSON.parse(buildExtractionUserMessage(request("x"))).task).toBe("extract_all");
  });
});
