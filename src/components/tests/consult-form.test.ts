import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import ConsultForm, { PrescriptionAction, Problem } from "../ConsultForm";
import RecordCard from "../RecordCard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const ITEM = {
  medicine: "Test syrup",
  dose: "5 ml",
  frequency: "daily",
  duration: "3 days",
};
const NOTE = { notes: "Seen.", assessment: "", followUp: "" };

const forms = (html: string) => html.match(/<form[ >]/g)?.length ?? 0;

describe("the consultation form", () => {
  it("is one form before the visit is completed", () => {
    const html = renderToStaticMarkup(
      createElement(ConsultForm, {
        appointmentId: "visit",
        completed: false,
        note: null,
        prescription: [],
      }),
    );
    expect(forms(html)).toBe(1);
    expect(html).toContain("Complete the consultation");
  });

  // Enter in a medicine field must issue the prescription, and never send the notes.
  it("keeps the notes and the prescription in two forms once the visit is completed", () => {
    const html = renderToStaticMarkup(
      createElement(ConsultForm, {
        appointmentId: "visit",
        completed: true,
        note: NOTE,
        prescription: [ITEM],
      }),
    );
    expect(forms(html)).toBe(2);
    const [notes, medicines] = html.split("<h3>Prescription</h3>");
    expect(notes).toContain("Save corrected notes");
    expect(notes).not.toContain("Test syrup");
    expect(medicines).toContain("Test syrup");
    expect(medicines).toContain("Issue updated prescription");
    expect(medicines).not.toContain("Save corrected notes");
  });
});

describe("a failed save", () => {
  // The session ended, and the typed notes are still on the page: sign in elsewhere.
  it("offers a sign-in link that opens in a new tab when the session ended", () => {
    const html = renderToStaticMarkup(createElement(Problem, { code: "not_signed_in" }));
    expect(html).toContain('href="/signin"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("noopener");
  });

  it("gives other refusals as plain text", () => {
    const html = renderToStaticMarkup(createElement(Problem, { code: "invalid_note" }));
    expect(html).toContain("Write the consultation notes");
    expect(html).not.toContain("<a ");
  });
});

describe("the prescription button", () => {
  const button = (props: Partial<Parameters<typeof PrescriptionAction>[0]>) =>
    renderToStaticMarkup(
      createElement(PrescriptionAction, {
        appointmentId: "visit",
        filled: [],
        issued: true,
        busy: false,
        ...props,
      }),
    );

  it("offers to withdraw when the list was emptied and there was a prescription", () => {
    const html = button({});
    expect(html).toContain("Withdraw prescription");
    expect(html).not.toContain("Issue updated prescription");
  });

  it("issues the list while it holds a medicine", () => {
    const html = button({ filled: [ITEM] });
    expect(html).toContain("Issue updated prescription");
    expect(html).not.toContain("Withdraw prescription");
  });

  it("has nothing to withdraw without an earlier prescription", () => {
    const html = button({ issued: false });
    expect(html).toContain("Issue updated prescription");
    expect(html).toContain("disabled");
  });
});

describe("a withdrawn prescription on a record card", () => {
  const entry = (items: (typeof ITEM)[]) => ({
    appointmentId: "visit",
    startsAt: new Date("2026-12-28T09:00:00.000Z"),
    doctorName: "Dr. Bilal",
    specialty: "Dentist",
    registrationNumber: "TEST-1",
    patientName: "Patient",
    report: null,
    note: null,
    prescription: { version: 2, issuedAt: new Date("2026-12-29T09:20:00.000Z"), items },
  });

  it.each(["en", "ur", "roman_ur", "ps"] as const)(
    "says so, not an empty table (%s)",
    (locale) => {
      const html = renderToStaticMarkup(
        createElement(RecordCard, { entry: entry([]), locale }),
      );
      expect(html).not.toContain("<table");
      const said = translator(locale)("prescriptionWithdrawn").replace("{date}", "");
      expect(html).toContain(said.split(" ")[0]!);
      expect(html).not.toContain("{date}");
    },
  );

  it("still shows the table for a prescription with medicines", () => {
    const html = renderToStaticMarkup(
      createElement(RecordCard, { entry: entry([ITEM]), locale: "en" }),
    );
    expect(html).toContain("<table");
    expect(html).not.toContain("withdrawn");
  });
});
