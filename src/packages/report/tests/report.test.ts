import { describe, expect, it } from "vitest";
import { doctorTemplate, intakeTemplateFor } from "@/packages/clinical-protocol";
import { initialState, applyTurn, type EngineState } from "@/packages/interview-engine";
import { assembleReport, type UtteranceRef } from "../index";

function stateWithGeneralInterview(): EngineState {
  let state = initialState("general", "en");
  state = applyTurn(state, {
    questionId: "general.chief_complaint",
    utteranceId: "u1",
    utteranceText: "I have had a bad headache for three days",
    extraction: {
      intent: "answer",
      updates: [{ slot: "chief_complaint", value: "a bad headache", quote: "bad headache" }],
    },
  });
  state = applyTurn(state, {
    questionId: "general.onset",
    utteranceId: "u2",
    utteranceText: "It started three days ago",
    extraction: {
      intent: "answer",
      updates: [{ slot: "onset", value: "three days ago", quote: "three days ago" }],
    },
  });
  state = applyTurn(state, {
    questionId: "general.duration",
    utteranceId: "u3",
    utteranceText: "three days",
    extraction: {
      intent: "answer",
      updates: [{ slot: "duration", value: "three days", quote: "three days" }],
    },
  });
  return applyTurn(state, {
    questionId: "general.current_medicines",
    utteranceId: "u4",
    utteranceText: "I take no medicines",
    extraction: { intent: "skip", updates: [] },
  });
}

const UTTERANCES: UtteranceRef[] = [
  { id: "u1", seq: 1, text: "I have had a bad headache for three days" },
  { id: "u2", seq: 2, text: "It started three days ago" },
  { id: "u3", seq: 3, text: "three days" },
  { id: "u4", seq: 4, text: "I take no medicines" },
];

describe("report assembly", () => {
  it("assembles the fixed sections in order with localized labels", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
    });

    expect(report.sections.map((section) => section.section)).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
    ]);
    expect(report.sections[0].label).toBe("Main complaint");

    const complaint = report.sections[0].items[0];
    expect(complaint.label).toBe("Main complaint");
    expect(complaint.value).toBe("a bad headache");
  });

  it("marks an item verified when its source utterance exists", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
    });
    const complaint = report.sections[0].items[0];
    expect(complaint.verified).toBe(true);
    expect(complaint.sourceUtteranceId).toBe("u1");
    expect(complaint.sourceQuote).toBe("I have had a bad headache for three days");
  });

  it("marks an item unverified when the source utterance is gone, and says so", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES.filter((utterance) => utterance.id !== "u2"),
    });
    const onset = report.sections[1].items.find((item) => item.label === "When it started");
    expect(onset?.verified).toBe(false);
    expect(onset?.value).toBe("three days ago");
    expect(onset?.note).toMatch(/not confirmed/i);
    expect(report.quality.unverified).toBe(1);
  });

  it("renders an unanswered item as not provided and lists it under missing information", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
    });
    const medicines = report.sections[3].items[0];
    expect(medicines.value).toBe("Not provided");
    expect(medicines.status).toBe("not_provided");

    const missing = report.sections[6];
    expect(missing.section).toBe("G");
    expect(missing.items.map((item) => item.label)).toContain("Current medicines");
  });

  it("reports counts a doctor can read at a glance", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
    });
    expect(report.quality.verified).toBe(3);
    expect(report.quality.notProvided).toBeGreaterThan(0);
    expect(report.quality.total).toBe(
      report.quality.verified + report.quality.unverified + report.quality.notProvided,
    );
  });

  it("carries the disclaimer, bank version and red flag state", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
      redFlag: { ruleId: "chest_pain", severity: "emergency" },
    });
    expect(report.disclaimer).toMatch(/not a diagnosis/i);
    expect(report.bankVersion).toBeTruthy();
    expect(report.redFlag?.severity).toBe("emergency");
  });

  it("translates section labels and the disclaimer for Urdu", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "ur",
      utterances: UTTERANCES,
    });
    expect(report.sections[0].label).toBe("بنیادی شکایت");
    expect(report.disclaimer).toContain("تشخیص");
  });

  it("is deterministic for the same input", () => {
    const input = {
      state: stateWithGeneralInterview(),
      locale: "en" as const,
      utterances: UTTERANCES,
    };
    expect(assembleReport(input)).toEqual(assembleReport(input));
  });

  it("does not invent a value that the patient never gave", () => {
    const report = assembleReport({
      state: stateWithGeneralInterview(),
      locale: "en",
      utterances: UTTERANCES,
    });
    const values = report.sections.flatMap((section) => section.items.map((item) => item.value));
    expect(values.join(" ")).not.toMatch(/diabetes|paracetamol|you should/i);
  });
});

describe("a report with a doctor's own questions", () => {
  it("holds the lines of that doctor's list, not those of the field", () => {
    const base = intakeTemplateFor("Dentist");
    const text = { en: "Do you smoke?", ur: "س", roman_ur: "s", ps: "س" };
    const report = assembleReport({
      state: initialState(
        base.id,
        "en",
        doctorTemplate(base, [{ key: "own_1", text }, { key: "allergies" }]),
      ),
      locale: "en",
      utterances: [],
    });
    const lines = report.sections
      .filter((section) => section.section !== "G")
      .flatMap((section) => section.items.map((item) => item.slot));
    expect(lines).toContain("own_1");
    expect(lines.filter((slot) => slot === "allergies")).toHaveLength(1);
    expect(lines).not.toContain("dent_where");
  });
});
