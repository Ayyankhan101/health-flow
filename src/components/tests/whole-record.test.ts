import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { WholeRecord as Data } from "@/lib/server/records";
import LifeLog from "../LifeLog";
import WholeRecord, { OpenRecord, withDates } from "../WholeRecord";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const t = translator("en");
const day = (value: string) => new Date(`${value}T09:00:00.000Z`);

const visit = {
  specialty: "Cardiologist",
  registrationNumber: "PMC-1",
  patientName: "Amina Khan",
  report: null,
  hasReport: false,
  reviewed: false,
};

const record: Data = {
  joinedAt: day("2026-01-05"),
  until: day("2026-12-30"),
  patient: {
    fullName: "Amina Khan",
    dateOfBirth: "1990-05-01",
    knownConditions: "ZQASTHMA",
  },
  appointments: [
    {
      ...visit,
      appointmentId: "late",
      doctorName: "Dr Late",
      startsAt: day("2026-11-01"),
      status: "missed",
      note: null,
      prescription: null,
    },
    {
      ...visit,
      appointmentId: "early",
      doctorName: "Dr Early",
      startsAt: day("2026-03-01"),
      status: "completed",
      note: {
        notes: "Rest.",
        assessment: "",
        followUp: "",
        version: 1,
        writtenAt: day("2026-03-01"),
      },
      prescription: {
        items: [
          { medicine: "Syrup", dose: "5 ml", frequency: "daily", duration: "3 days" },
        ],
        version: 1,
        issuedAt: day("2026-03-01"),
      },
    },
  ],
  intakes: [
    {
      submissionId: "draft",
      status: "ready",
      startedAt: day("2026-06-01"),
      submittedAt: null,
      report: null,
      words: `ZQWORDS since May ${"and on ".repeat(60)}ZQEND`,
      sent: false,
      live: false,
      awaitsPayment: false,
      reviewed: false,
    },
  ],
};

const order = (html: string, parts: string[]) => parts.map((part) => html.indexOf(part));

describe("the whole record on the profile", () => {
  it("asks for the password first, and shows none of the record", () => {
    const html = renderToStaticMarkup(createElement(WholeRecord, { locale: "en" }));
    expect(html).toContain(t("wholeRecordTitle"));
    expect(html).toMatch(
      /<input[^>]*type="password"[^>]*autoComplete="current-password"/,
    );
    expect(html).toContain(t("wholeRecordOpen"));
    expect(html).not.toContain(t("logAccountCreated"));
  });

  it("runs from the day of the account to today, oldest first, only to read", () => {
    const html = renderToStaticMarkup(
      createElement(OpenRecord, { record, locale: "en", onClose: () => {} }),
    );
    const places = order(html, [
      "ZQASTHMA",
      t("logAccountCreated"),
      "Dr Early",
      "ZQWORDS",
      "Dr Late",
    ]);
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(html).toContain("From January 5, 2026 to December 30, 2026");
    expect(html).not.toContain(t("removeDraft"));
    expect(html).not.toContain(t("continueAnswers"));
    // The whole of it, where the health records page shortens long words.
    expect(html).toContain("ZQEND");
  });

  it("reads the dates back from what the server sends", () => {
    expect(withDates(JSON.parse(JSON.stringify(record)))).toEqual(record);
  });

  it("leaves the health records page newest first, with its buttons", () => {
    const html = renderToStaticMarkup(createElement(LifeLog, { record, locale: "en" }));
    const places = order(html, [
      "Dr Late",
      "ZQWORDS",
      "Dr Early",
      t("logAccountCreated"),
    ]);
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(html).toContain(t("removeDraft"));
  });
});
