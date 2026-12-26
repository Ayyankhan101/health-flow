import { describe, expect, it } from "vitest";
import type { ReportContent, ReportEntry } from "../server/reports";
import { draftBlocks } from "../draft-blocks";

const entry = (
  overrides: Partial<ReportEntry> & Pick<ReportEntry, "slot">,
): ReportEntry => ({
  value: null,
  quote: null,
  status: "not_provided",
  verified: false,
  by: "ai",
  ...overrides,
});

const content: ReportContent = {
  templateId: "intake",
  locale: "en",
  bankVersion: "test",
  redFlag: null,
  originalWords: [
    "I have had a cough for two days and it keeps me awake. It is about 3 out of 10.",
  ],
  items: [
    entry({
      slot: "chief_complaint",
      value: "a cough that keeps me awake",
      quote: "a cough for two days and it keeps me awake",
      status: "provided",
      verified: true,
    }),
    entry({
      slot: "duration",
      value: "two days",
      quote: "for two days",
      status: "provided",
      verified: true,
    }),
    entry({ slot: "severity", value: "3", status: "provided", verified: false }),
    entry({ slot: "allergies" }),
    entry({ slot: "current_medicines" }),
  ],
};

describe("the three blocks of the AI draft", () => {
  it("shows the patient's words exactly as written in the first block", () => {
    expect(draftBlocks(content, "en").words).toEqual(content.originalWords);
  });

  it("keeps only what was reported in the second block", () => {
    const { keyPoints } = draftBlocks(content, "en");
    expect(keyPoints.map((point) => point.slot)).toEqual([
      "chief_complaint",
      "duration",
      "severity",
    ]);
    expect(keyPoints[1]).toMatchObject({
      label: "How long it has lasted",
      value: "two days",
    });
  });

  it("explains each point under its section, with the patient's own quote, in the third", () => {
    const { details } = draftBlocks(content, "en");
    const flat = details.flatMap((section) => section.points);
    expect(flat.map((point) => point.slot)).toEqual([
      "chief_complaint",
      "duration",
      "severity",
    ]);
    expect(flat.find((point) => point.slot === "duration")).toMatchObject({
      quote: "for two days",
      confirmed: true,
    });
    expect(flat.find((point) => point.slot === "severity")).toMatchObject({
      quote: null,
      confirmed: false,
    });
    expect(details.map((section) => section.section)).toEqual(["A", "B", "C"]);
    expect(details[0]!.heading).toBe("Main complaint");
  });

  it("shows the whole sentence each point came from, as the patient wrote it", () => {
    const { details } = draftBlocks(content, "en");
    const flat = details.flatMap((section) => section.points);
    expect(flat.find((point) => point.slot === "duration")!.context).toBe(
      "I have had a cough for two days and it keeps me awake.",
    );
    // No supporting words, so there is no sentence to show.
    expect(flat.find((point) => point.slot === "severity")!.context).toBeNull();
  });

  it("finds the sentence in Urdu text too", () => {
    const urdu: ReportContent = {
      ...content,
      originalWords: ["مجھے دو دن سے کھانسی ہے۔ رات کو نیند نہیں آتی۔"],
      items: [
        entry({
          slot: "duration",
          value: "دو دن",
          quote: "دو دن سے",
          status: "provided",
          verified: true,
        }),
      ],
    };
    expect(draftBlocks(urdu, "ur").details[0]!.points[0]!.context).toBe(
      "مجھے دو دن سے کھانسی ہے۔",
    );
  });

  it("lists what was not mentioned separately instead of hiding it", () => {
    const { missing } = draftBlocks(content, "en");
    expect(missing.map((item) => item.slot)).toEqual(["allergies", "current_medicines"]);
  });

  it("writes labels in the patient's language", () => {
    const { keyPoints } = draftBlocks(content, "ur");
    expect(keyPoints[1]!.label).not.toBe("How long it has lasted");
  });

  it("never adds words of its own to what the patient reported", () => {
    const blocks = draftBlocks(content, "en");
    const reported = new Set([
      ...content.originalWords,
      ...content.items.flatMap((item) => [item.value, item.quote]),
    ]);
    const shown = [
      ...blocks.words,
      ...blocks.keyPoints.map((point) => point.value),
      ...blocks.details.flatMap((section) =>
        section.points.flatMap((point) => [point.value, point.quote]),
      ),
    ].filter((text): text is string => text !== null);
    for (const text of shown) expect(reported.has(text)).toBe(true);
  });
});
