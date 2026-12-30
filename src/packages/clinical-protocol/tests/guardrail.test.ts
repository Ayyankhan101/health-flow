import { describe, expect, it } from "vitest";
import { findUnsafeContent, isSafePatientMessage, termsAdded } from "../index";

describe("output guardrail", () => {
  it("blocks a named diagnosis", () => {
    expect(findUnsafeContent("It looks like you have diabetes")?.kind).toBe("diagnosis");
  });

  it("blocks a named medicine and a dose instruction", () => {
    expect(findUnsafeContent("Take panadol twice a day")?.kind).toBe("drug");
    expect(findUnsafeContent("aap ko paracetamol lein")?.kind).toBe("drug");
  });

  it("blocks a diagnosis stated in Roman Urdu", () => {
    expect(isSafePatientMessage("aap ko typhoid hai")).toBe(false);
  });

  it("allows an ordinary follow-up question", () => {
    expect(isSafePatientMessage("When did this problem start?")).toBe(true);
    expect(isSafePatientMessage("Kya koi aur alamat bhi hain?")).toBe(true);
  });

  it("does not match inside a longer word", () => {
    expect(isSafePatientMessage("The pain is in my chest")).toBe(true);
    expect(isSafePatientMessage("strokeless")).toBe(true);
  });
});

describe("a term that only one of two texts has", () => {
  it("is found, whatever the case, and each once", () => {
    expect(
      termsAdded(
        "I have diabetes and take insulin. Diabetes!",
        "Mujhe sugar hai, INSULIN",
      ),
    ).toEqual(["diabetes"]);
    expect(termsAdded("I have a cough", "khansi hai")).toEqual([]);
  });
});

describe("more than one of them", () => {
  it.each([
    ["antibiotics", "antibiotic"],
    ["ulcers", "ulcer"],
    ["two infections", "infection"],
    ["painkillers", "painkiller"],
    ["strokes", "stroke"],
  ])("finds %s", (text, term) => {
    expect(findUnsafeContent(text)?.term).toBe(term);
    expect(termsAdded(text, "مجھے درد ہے")).toEqual([term]);
  });

  it("is not a word that only begins the same", () => {
    expect(findUnsafeContent("cancelled")).toBeNull();
    expect(termsAdded("ulcers", "an ulcer")).toEqual([]);
  });
});
