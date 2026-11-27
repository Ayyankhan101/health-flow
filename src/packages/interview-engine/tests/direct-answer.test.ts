import { describe, expect, it } from "vitest";
import { getTemplate } from "@/packages/clinical-protocol";
import { directAnswer } from "../index";

function question(id: string) {
  const found = getTemplate("general")?.questions.find((entry) => entry.id === id);
  if (!found) throw new Error(`no question ${id}`);
  return found;
}

describe("directAnswer", () => {
  it("reads a tapped choice without a model", () => {
    expect(directAnswer(question("general.has_pain"), "Yes", "en")).toEqual({
      intent: "answer",
      updates: [{ slot: "has_pain", value: "yes", quote: "Yes" }],
    });
  });

  it("matches the label in the patient's own language, ignoring case and spacing", () => {
    const urdu = directAnswer(question("general.has_pain"), "  ہاں ", "ur");
    expect(urdu?.updates[0]).toMatchObject({ slot: "has_pain", value: "yes" });
    const roman = directAnswer(question("general.has_pain"), "nahi", "roman_ur");
    expect(roman?.updates[0]).toMatchObject({ value: "no" });
  });

  it("leaves a sentence for the model, even if it starts with a choice word", () => {
    expect(
      directAnswer(question("general.has_pain"), "yes my chest hurts a lot", "en"),
    ).toBeNull();
  });

  it("reads a tapped number on a scale question", () => {
    expect(directAnswer(question("general.severity"), "7", "en")?.updates[0]).toMatchObject({
      slot: "severity",
      value: "7",
      quote: "7",
    });
  });

  it("does not accept a number outside the scale or on a text question", () => {
    expect(directAnswer(question("general.severity"), "11", "en")).toBeNull();
    expect(directAnswer(question("general.severity"), "seven", "en")).toBeNull();
    expect(directAnswer(question("general.onset"), "7", "en")).toBeNull();
  });
});
