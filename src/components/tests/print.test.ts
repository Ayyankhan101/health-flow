import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import RecordCard from "../RecordCard";
import RecordIntake from "../RecordIntake";
import RecordAppointment from "../RecordAppointment";
import { openSummariesWhilePrinting } from "../PrintButton";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

/** A page with these summaries, and the events a browser sends around printing. */
function aPage(states: boolean[]) {
  const summaries = states.map((open) => ({ open }));
  const listeners: Record<string, (() => void)[]> = {};
  const events = {
    addEventListener: (name: string, run: () => void) =>
      (listeners[name] = [...(listeners[name] ?? []), run]),
    removeEventListener: (name: string, run: () => void) =>
      (listeners[name] = (listeners[name] ?? []).filter((other) => other !== run)),
  };
  const root = {
    querySelectorAll: (selector: string) => {
      expect(selector).toBe("details:not([open])");
      return summaries.filter((summary) => !summary.open);
    },
  };
  const fire = (name: string) => (listeners[name] ?? []).forEach((run) => run());
  return { summaries, events, root, fire, listeners };
}

describe("printing the record", () => {
  it("opens every closed summary when the browser starts to print, and shuts them after", () => {
    const page = aPage([false, true, false]);
    openSummariesWhilePrinting(page.events as never, page.root as never);
    page.fire("beforeprint");
    expect(page.summaries.map((summary) => summary.open)).toEqual([true, true, true]);
    page.fire("afterprint");
    // The one the reader had opened stays as it was.
    expect(page.summaries.map((summary) => summary.open)).toEqual([false, true, false]);
  });

  it("does the same when the button prints", () => {
    const page = aPage([false, false]);
    const { open } = openSummariesWhilePrinting(page.events as never, page.root as never);
    open();
    page.fire("beforeprint");
    expect(page.summaries.every((summary) => summary.open)).toBe(true);
    page.fire("afterprint");
    expect(page.summaries.every((summary) => !summary.open)).toBe(true);
  });

  it("stops listening when the page is left", () => {
    const page = aPage([false]);
    const { stop } = openSummariesWhilePrinting(page.events as never, page.root as never);
    stop();
    page.fire("beforeprint");
    expect(page.summaries[0]!.open).toBe(false);
  });
});

describe("what a printed record does not carry", () => {
  const entry = {
    appointmentId: "visit",
    startsAt: new Date("2026-12-28T09:00:00.000Z"),
    doctorName: "Dr. Bilal",
    specialty: "Dentist",
    registrationNumber: "TEST-1",
    patientName: "Patient",
    report: null,
    note: null,
    prescription: null,
  };

  it("leaves out the buttons of an answers card", () => {
    const html = renderToStaticMarkup(
      createElement(RecordIntake, {
        locale: "en",
        entry: {
          submissionId: "00000000-0000-4000-8000-000000000001",
          status: "ready",
          startedAt: new Date(),
          submittedAt: null,
          report: null,
          words: "A cough",
          sent: false,
          live: false,
          awaitsPayment: false,
          reviewed: false,
        },
      }),
    );
    expect(html).toMatch(/<div class="tools noprint">/);
  });

  it("leaves out the link of a visit that has not happened", () => {
    const html = renderToStaticMarkup(
      createElement(RecordAppointment, {
        locale: "en",
        entry: {
          ...entry,
          submissionId: null,
          status: "confirmed",
          hasReport: false,
          awaitsPayment: false,
          reviewed: false,
        },
      }),
    );
    expect(html).toMatch(/<a class="more noprint" href="\/appointments">/);
    expect(html).toContain(translator("en")("navAppointments"));
  });

  it("leaves out the doctor's button to translate", () => {
    const words = "mujhe pet mein dard hai jumay se";
    const line = (slot: string, value: string, quote: string) => ({
      slot,
      value,
      quote,
      status: "provided",
      verified: true,
      by: "ai",
    });
    const html = renderToStaticMarkup(
      createElement(RecordCard, {
        locale: "en",
        audience: "doctor",
        canTranslate: true,
        entry: {
          ...entry,
          english: {},
          report: {
            templateId: "intake.gynecologist",
            locale: "roman_ur",
            bankVersion: "t",
            redFlag: null,
            originalWords: [words],
            items: [
              line("chief_complaint", "Belly pain", "pet mein dard"),
              line("duration", "jumay se", "jumay se"),
            ],
          },
        } as never,
      }),
    );
    expect(html).toMatch(/<span class="noprint"><button[^>]*>Translate to English/);
  });
});
