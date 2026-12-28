import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { Draft } from "@/lib/server/intake";
import type { ReportContent, ReportEntry } from "@/lib/server/reports";
import { getTemplate } from "@/packages/clinical-protocol";
import DraftBlocks from "../DraftBlocks";
import Intake from "../Intake";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const t = translator("en");

const line = (slot: ReportEntry["slot"], value: string | null, quote = value) =>
  ({
    slot,
    value,
    quote,
    status: value ? "provided" : "not_provided",
    verified: Boolean(value),
    by: "ai",
  }) satisfies ReportEntry;

const summary: ReportContent = {
  templateId: "intake.gynecologist",
  locale: "en",
  bankVersion: "test",
  redFlag: null,
  originalWords: ["My lower belly hurts since Friday"],
  items: [
    line("chief_complaint", "My lower belly hurts"),
    line("duration", "Since Friday", "since Friday"),
    line("severity", null),
  ],
};

const question = getTemplate("intake.gynecologist")!.questions.find(
  (entry) => entry.slot === "severity",
)!;

const draft: Draft = {
  submissionId: "00000000-0000-4000-8000-000000000001",
  status: "in_progress",
  startedAt: "2026-12-28T09:00:00.000Z",
  locale: "en",
  specialty: "Gynecologist",
  question: { id: question.id, slot: question.slot, text: question.text },
  progress: { number: 2, total: 9 },
  askedAgain: false,
  redFlag: null,
  description: summary.originalWords[0]!,
  summary,
};

const blocks = (props: Partial<Parameters<typeof DraftBlocks>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(DraftBlocks, { content: summary, locale: "en", ...props }),
  );
const intake = (props: Partial<Parameters<typeof Intake>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(Intake, { locale: "en", initial: draft, consented: true, ...props }),
  );

/** The given texts stand in this order on the screen. */
function expectInOrder(html: string, texts: string[]) {
  const places = texts.map((text) => html.indexOf(text));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
}

describe("the summary on screen", () => {
  it("shows the main complaint first and highlighted, then the answers, then the words", () => {
    const html = blocks();
    expectInOrder(html, [
      "<mark>My lower belly hurts</mark>",
      t("blockAnswersTitle"),
      "since Friday</dd>",
      t("notMentioned"),
      t("blockWordsTitle"),
      "<mark>since Friday</mark>",
    ]);
  });

  it("does not call a question missing while it is still to be asked", () => {
    expect(blocks({ unfinished: true })).not.toContain(t("notMentioned"));
  });

  it("speaks of the patient when a doctor reads it", () => {
    expect(blocks({ viewer: "doctor" })).toContain("The patient&#x27;s own words");
  });
});

describe("the intake screen", () => {
  it("shows the summary above the question, and how many questions there are", () => {
    expectInOrder(intake(), [
      t("summaryTitle"),
      "<mark>My lower belly hurts</mark>",
      "Question 2 of 9",
      question.text.en,
    ]);
  });

  it("says why a question is asked a second time", () => {
    expect(intake()).not.toContain(t("askedAgain"));
    expect(intake({ initial: { ...draft, askedAgain: true } })).toContain(
      t("askedAgain"),
    );
  });

  it("tells a new patient that questions and a summary follow", () => {
    expectInOrder(intake({ initial: null }), [
      t("ownWords"),
      t("questionsTitle"),
      t("questionsWaiting"),
      t("summaryTitle"),
      t("summaryWaiting"),
    ]);
  });
});
