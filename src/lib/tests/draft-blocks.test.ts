import { describe, expect, it } from "vitest";
import type { ReportContent, ReportEntry } from "../server/reports";
import { draftBlocks, lineLabel, withChanges } from "../draft-blocks";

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

const said = (slot: ReportEntry["slot"], value: string, quote: string | null) =>
  entry({ slot, value, quote, status: "provided", verified: quote !== null });

const content: ReportContent = {
  templateId: "intake.gynecologist",
  locale: "en",
  bankVersion: "test",
  redFlag: null,
  originalWords: [
    "I have had a cough for two days and it keeps me awake.",
    "About 3 out of 10",
    "No",
  ],
  items: [
    // Not first in the stored list, so its place never depends on the order.
    said("duration", "2 days", "for two days"),
    said("chief_complaint", "Cough at night", "a cough"),
    said("severity", "3 / 10", "3"),
    said("gyn_pregnant", "Not pregnant", "No"),
    entry({ slot: "allergies" }),
    entry({ slot: "current_medicines" }),
  ],
};

/** An Urdu speaker's report: the AI writes its values in English. */
const urdu: ReportContent = {
  ...content,
  locale: "ur",
  originalWords: ["مجھے دو دن سے کھانسی ہے۔ رات کو نیند نہیں آتی۔"],
  items: [
    said("chief_complaint", "Cough", "کھانسی"),
    said("duration", "2 days", "دو دن سے"),
  ],
};

const used = (parts: { text: string; used: boolean }[]) =>
  parts.filter((part) => part.used).map((part) => part.text);

describe("a line that answers a question in the doctor's own words", () => {
  const SMOKE = {
    en: "Do you smoke?",
    ur: "کیا آپ سگریٹ پیتے ہیں؟",
    roman_ur: "Kya aap cigarette peete hain?",
    ps: "ایا تاسو سګرټ څکوئ؟",
  };
  const own: ReportContent = {
    ...content,
    questionTexts: { own_1: SMOKE },
    items: [
      ...content.items,
      said("own_1", "Ten a day", "ten"),
      entry({ slot: "own_2" }),
    ],
  };

  it("is labelled with that question, in the reader's language", () => {
    for (const locale of ["en", "ur", "roman_ur", "ps"] as const) {
      expect(lineLabel(own, "own_1", locale)).toBe(SMOKE[locale]);
      expect(
        draftBlocks(own, locale).answers.find((line) => line.slot === "own_1")?.label,
      ).toBe(SMOKE[locale]);
    }
  });

  it("falls back to a general label, and leaves the other lines as they are", () => {
    expect(lineLabel(own, "own_2", "en")).toBe("The doctor's question");
    expect(lineLabel(own, "duration", "en")).toBe(lineLabel(content, "duration", "en"));
  });
});

describe("the summary of a report", () => {
  it("puts the main complaint on its own, wherever the report stored it", () => {
    const blocks = draftBlocks(content, "en");
    expect(blocks.complaint).toMatchObject({ slot: "chief_complaint", text: "a cough" });
    expect(blocks.answers.map((line) => line.slot)).toEqual([
      "duration",
      "severity",
      "gyn_pregnant",
    ]);
  });

  it("has no main complaint to show when none was given", () => {
    const none = { ...content, items: [entry({ slot: "chief_complaint" })] };
    expect(draftBlocks(none, "en").complaint).toBeNull();
  });

  it("names each answer in the reader's language, a doctor's question by its text", () => {
    const { answers } = draftBlocks(content, "en");
    expect(answers[0]!.label).toBe("How long it has lasted");
    expect(answers[2]!.label).toMatch(/pregnant.*\?$/i);
    expect(draftBlocks(urdu, "ur").answers[0]!.label).not.toBe("How long it has lasted");
  });

  it("shows patients their own words, not the English the AI wrote for the doctor", () => {
    const blocks = draftBlocks(urdu, "ur");
    expect(blocks.complaint).toMatchObject({ text: "کھانسی", words: null });
    expect(blocks.answers[0]).toMatchObject({ text: "دو دن سے", words: null });
  });

  it("shows a doctor the English, with the patient's words under it", () => {
    const blocks = draftBlocks(urdu, "en", "doctor");
    expect(blocks.complaint).toMatchObject({ text: "Cough", words: "کھانسی" });
    expect(blocks.answers[0]).toMatchObject({ text: "2 days", words: "دو دن سے" });
  });

  it("does not repeat words that are the same as the answer", () => {
    const same = { ...content, items: [said("duration", "Two days", "two days")] };
    expect(draftBlocks(same, "en", "doctor").answers[0]!.words).toBeNull();
  });

  it("keeps the scale on a score, for the patient too", () => {
    const score = draftBlocks(content, "en").answers.find(
      (line) => line.slot === "severity",
    );
    expect(score!.text).toBe("3 / 10");
  });

  it("shows a line a person rewrote as they wrote it", () => {
    const fixed: ReportContent = {
      ...urdu,
      items: [{ ...said("duration", "تین دن", null), by: "patient", verified: true }],
    };
    expect(draftBlocks(fixed, "ur").answers[0]).toMatchObject({
      text: "تین دن",
      words: null,
      confirmed: true,
    });
  });

  it("says when an answer could not be confirmed", () => {
    const unsure = { ...content, items: [said("duration", "2 days", null)] };
    expect(draftBlocks(unsure, "en").answers[0]!.confirmed).toBe(false);
  });

  it("lists what was not mentioned separately instead of hiding it", () => {
    const { missing } = draftBlocks(content, "en");
    expect(missing.map((item) => item.slot)).toEqual(["allergies", "current_medicines"]);
  });

  it("tells a doctor which of them were never asked, and a patient only that they are missing", () => {
    const unasked: ReportContent = {
      ...content,
      items: [
        entry({ slot: "severity" }),
        entry({ slot: "allergies", asked: false }),
        entry({ slot: "current_medicines", asked: false }),
      ],
    };
    const slots = (lines: { slot: string }[]) => lines.map((line) => line.slot);
    const doctor = draftBlocks(unasked, "en", "doctor");
    expect(slots(doctor.missing)).toEqual(["severity"]);
    expect(slots(doctor.notAsked)).toEqual(["allergies", "current_medicines"]);
    const patient = draftBlocks(unasked, "en");
    expect(slots(patient.missing)).toEqual([
      "severity",
      "allergies",
      "current_medicines",
    ]);
    expect(patient.notAsked).toEqual([]);
  });

  it("never adds words of its own to what the patient reported", () => {
    const reported = new Set(
      content.items.flatMap((item) => [item.value, item.quote, null]),
    );
    for (const viewer of ["patient", "doctor"] as const) {
      const { complaint, answers } = draftBlocks(content, "en", viewer);
      for (const line of [complaint!, ...answers]) {
        expect(reported.has(line.text)).toBe(true);
        expect(reported.has(line.words)).toBe(true);
      }
    }
  });
});

describe("changes the patient has not sent yet", () => {
  const after = (changes: Parameters<typeof withChanges>[1]) =>
    draftBlocks(withChanges(urdu, changes), "ur");

  it("show in the summary as the patient wrote them", () => {
    const { complaint, answers } = after({ duration: " تین دن " });
    expect(answers[0]).toMatchObject({ text: "تین دن", confirmed: true });
    expect(complaint!.text).toBe("کھانسی");
  });

  it("move an emptied line to what was not mentioned, and an answered one out of it", () => {
    expect(after({ duration: " " }).missing.map((item) => item.slot)).toEqual([
      "duration",
    ]);
    const answered = draftBlocks(withChanges(content, { allergies: "Dust" }), "en");
    expect(answered.answers.map((line) => line.text)).toContain("Dust");
    expect(answered.missing.map((item) => item.slot)).toEqual(["current_medicines"]);
  });

  it("leave a line that was never asked so, when it is filled and emptied again", () => {
    const unasked = { ...content, items: [entry({ slot: "allergies", asked: false })] };
    const emptied = withChanges(withChanges(unasked, { allergies: "Dust" }), {
      allergies: "",
    });
    const { missing, notAsked } = draftBlocks(emptied, "en", "doctor");
    expect(missing).toEqual([]);
    expect(notAsked.map((item) => item.slot)).toEqual(["allergies"]);
  });

  it("leave the report itself as it is", () => {
    const before = structuredClone(urdu);
    after({ duration: "تین دن" });
    expect(urdu).toEqual(before);
  });
});

describe("the patient's own words in the summary", () => {
  it("are complete and unchanged", () => {
    const { words } = draftBlocks(content, "en");
    expect(words.map((parts) => parts.map((part) => part.text).join(""))).toEqual(
      content.originalWords,
    );
  });

  it("mark the parts the summary uses", () => {
    const { words } = draftBlocks(content, "en");
    expect(used(words[0]!)).toEqual(["a cough", "for two days"]);
    expect(used(words[1]!)).toEqual(["3"]);
  });

  it("mark parts in Urdu too", () => {
    expect(used(draftBlocks(urdu, "ur").words[0]!)).toEqual(["دو دن سے", "کھانسی"]);
  });

  it("mark a short answer where it was given, not inside other words", () => {
    const elsewhere = {
      ...content,
      originalWords: ["Nothing helps, and I have no idea why.", "No"],
      items: [said("gyn_pregnant", "Not pregnant", "No")],
    };
    const { words } = draftBlocks(elsewhere, "en");
    expect(used(words[0]!)).toEqual([]);
    expect(used(words[1]!)).toEqual(["No"]);
  });

  it("never mark half a word", () => {
    const half = {
      ...content,
      originalWords: ["Nothing helps"],
      items: [said("allergies", "None", "no")],
    };
    expect(used(draftBlocks(half, "en").words[0]!)).toEqual([]);
  });

  it("mark parts that overlap as one", () => {
    const overlapping = {
      ...content,
      originalWords: ["a bad cough for two days"],
      items: [
        said("chief_complaint", "Bad cough", "a bad cough for"),
        said("duration", "2 days", "for two days"),
      ],
    };
    expect(used(draftBlocks(overlapping, "en").words[0]!)).toEqual([
      "a bad cough for two days",
    ]);
  });
});

describe("the summary in English for a doctor", () => {
  const words = urdu.originalWords[0]!;
  const rewritten: ReportEntry = {
    ...said("allergies", "گرد سے", null),
    by: "patient",
    verified: true,
  };
  const mixed: ReportContent = {
    ...urdu,
    items: [
      said("chief_complaint", "Cough", "کھانسی"),
      // Kept in the patient's own words, because the AI did not answer.
      said("duration", "دو دن سے", "دو دن سے"),
      rewritten,
      said("severity", "7 / 10", "7"),
    ],
  };
  const english = {
    [words]: "I have had a cough for two days. I cannot sleep at night.",
    "دو دن سے": "For two days",
    "گرد سے": "From dust",
  };
  const line = (slot: string, known: Record<string, string>) =>
    draftBlocks(mixed, "en", "doctor", known).answers.find(
      (entry) => entry.slot === slot,
    )!;

  it("puts the English first, with the patient's words under it", () => {
    expect(line("duration", english)).toMatchObject({
      text: "For two days",
      words: "دو دن سے",
      english: { text: "For two days", adds: [] },
    });
    expect(line("allergies", english)).toMatchObject({
      text: "From dust",
      words: "گرد سے",
    });
    const blocks = draftBlocks(mixed, "en", "doctor", english);
    expect(blocks.wordsInEnglish).toEqual([{ text: english[words], adds: [] }]);
    expect(blocks.words[0]!.map((part) => part.text).join("")).toBe(words);
    expect(blocks.untranslated).toBe(false);
  });

  it("says what is not in English yet, and nothing about what is", () => {
    const blocks = draftBlocks(mixed, "en", "doctor", {});
    expect(blocks.untranslated).toBe(true);
    expect(blocks.wordsInEnglish).toEqual([{ text: null, adds: [] }]);
    expect(line("duration", {})).toMatchObject({
      text: "دو دن سے",
      words: null,
      english: { text: null },
    });
    expect(blocks.complaint).toMatchObject({ text: "Cough", english: null });
    expect(line("severity", {}).english).toBeNull();
  });

  it("shows a text once when its English is the same", () => {
    const drug = {
      ...mixed,
      locale: "roman_ur" as const,
      originalWords: ["Panadol"],
      items: [],
    };
    const blocks = draftBlocks(drug, "en", "doctor", { Panadol: "panadol" });
    expect(blocks.wordsInEnglish).toEqual([null]);
    expect(blocks.untranslated).toBe(false);
  });

  it("names an illness or medicine that only the translation has", () => {
    const sugar = {
      ...mixed,
      originalWords: ["Mujhe sugar hai, insulin leta hoon"],
      locale: "roman_ur" as const,
      items: [],
    };
    const blocks = draftBlocks(sugar, "en", "doctor", {
      "Mujhe sugar hai, insulin leta hoon": "I have diabetes, I take insulin",
    });
    expect(blocks.wordsInEnglish[0]!.adds).toEqual(["diabetes"]);
  });

  it("is not for the patient, who reads their own words", () => {
    const blocks = draftBlocks(mixed, "ur", "patient", english);
    expect(blocks.answers[0]).toMatchObject({ text: "دو دن سے", english: null });
    expect(blocks.wordsInEnglish).toEqual([null]);
    expect(blocks.untranslated).toBe(false);
  });

  it("leaves an English intake as it was", () => {
    const blocks = draftBlocks(content, "en", "doctor");
    expect(blocks.wordsInEnglish).toEqual([null, null, null]);
    expect(blocks.untranslated).toBe(false);
  });
});
