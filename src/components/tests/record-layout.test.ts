import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { PatientRecord, RecordAppointment } from "@/lib/server/records";
import type { ReportContent, ReportEntry } from "@/lib/server/reports";
import { LOCALES } from "@/packages/clinical-protocol";
import LifeLog from "../LifeLog";
import PersonFacts from "../PersonFacts";
import RecordCard from "../RecordCard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

const t = translator("en");
const day = (value: string) => new Date(`${value}T09:00:00.000Z`);

const line = (slot: ReportEntry["slot"], value: string, quote = value): ReportEntry => ({
  slot,
  value,
  quote,
  status: "provided",
  verified: true,
  by: "ai",
});

const report = (complaint: string, locale: ReportContent["locale"] = "en") =>
  ({
    templateId: "intake.gynecologist",
    locale,
    bankVersion: "test",
    redFlag: null,
    originalWords: [complaint],
    items: [line("chief_complaint", complaint), line("duration", "Since Friday")],
  }) satisfies ReportContent;

const medicine = (name: string) => ({
  medicine: name,
  dose: "1 tablet",
  frequency: "Once a day",
  duration: "5 days",
});

const visit = (
  appointmentId: string,
  startsAt: string,
  more: Partial<RecordAppointment> = {},
): RecordAppointment => ({
  appointmentId,
  submissionId: null,
  startsAt: day(startsAt),
  doctorName: `Dr ${appointmentId}`,
  specialty: "Cardiologist",
  registrationNumber: "TEST-1",
  patientName: "Amina Khan",
  status: "completed",
  hasReport: false,
  awaitsPayment: false,
  reviewed: false,
  report: null,
  note: {
    notes: `ZQNOTES-${appointmentId}`,
    assessment: `ZQFOUND-${appointmentId}`,
    followUp: `ZQNEXT-${appointmentId}`,
    version: 1,
    writtenAt: day(startsAt),
  },
  prescription: null,
  ...more,
});

const answers = (
  submissionId: string,
  more: Partial<PatientRecord["intakes"][number]> = {},
): PatientRecord["intakes"][number] => ({
  submissionId,
  status: "submitted",
  startedAt: day("2026-10-01"),
  submittedAt: day("2026-10-01"),
  report: report(`ZQSAID-${submissionId}`),
  words: null,
  sent: true,
  live: false,
  awaitsPayment: false,
  reviewed: false,
  ...more,
});

const log = (
  record: Partial<PatientRecord>,
  more: Partial<Parameters<typeof LifeLog>[0]> = {},
) =>
  renderToStaticMarkup(
    createElement(LifeLog, {
      record: { joinedAt: day("2026-01-05"), appointments: [], intakes: [], ...record },
      locale: "en",
      ...more,
    }),
  );

/** What a closed row shows: the summary of each visit, without its tags. */
const rows = (html: string) =>
  [
    ...html.matchAll(/<details class="visit-row"( open="")?><summary>(.*?)<\/summary>/g),
  ].map(([, open, summary]) => ({
    open: Boolean(open),
    text: summary!
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    html: summary!,
  }));

const inOrder = (html: string, parts: string[]) => {
  const places = parts.map((part) => html.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
};

const full: Partial<PatientRecord> = {
  appointments: [
    visit("Coming", "2027-02-01", {
      status: "confirmed",
      note: null,
      submissionId: "held",
    }),
    visit("New", "2026-11-01", { report: report("ZQCOUGH") }),
    visit("Old", "2026-03-01"),
    visit("Gone", "2026-08-01", { status: "cancelled", note: null }),
  ],
  intakes: [
    answers("held", { live: true }),
    answers("draft", { status: "ready", sent: false, submittedAt: null }),
    answers("replaced", { status: "discarded", sent: false }),
  ],
};

describe("the groups of the health record", () => {
  it("puts what comes next first, then past visits, then the closed rest", () => {
    const html = log(full);
    inOrder(html, [
      t("bookedVisits"),
      "Dr Coming",
      "ZQSAID-held",
      t("unsentAnswers"),
      "ZQSAID-draft",
      t("pastVisits"),
      "ZQCOUGH",
      "Dr Old",
      t("otherEntries"),
      // Newest first here too: the answers are of October, the visit was in August.
      "ZQSAID-replaced",
      "Dr Gone",
      t("logAccountCreated"),
    ]);
    expect(html).toMatch(/<details class="other-entries[^"]*"><summary>/);
  });

  it("runs from the day of the account on the profile, with nothing to press but rows", () => {
    const html = log(full, { oldestFirst: true });
    inOrder(html, [
      t("logAccountCreated"),
      t("pastVisits"),
      "Dr Old",
      "ZQCOUGH",
      t("bookedVisits"),
      "ZQSAID-held",
      t("unsentAnswers"),
      "ZQSAID-draft",
      t("otherEntries"),
      "Dr Gone",
      "ZQSAID-replaced",
    ]);
    expect(html).not.toContain(t("removeDraft"));
    expect(html).not.toContain(t("openAnswers"));
  });

  it("leaves out a group with nothing in it", () => {
    const html = log({});
    for (const key of [
      "bookedVisits",
      "unsentAnswers",
      "pastVisits",
      "otherEntries",
    ] as const) {
      expect(html).not.toContain(t(key));
    }
    expect(html).toContain(t("logAccountCreated"));
  });

  it("keeps the answers of a coming visit in it, with the way to open them", () => {
    const html = log(full);
    const booked = html.slice(
      html.indexOf(t("bookedVisits")),
      html.indexOf(t("unsentAnswers")),
    );
    expect(booked).toContain('href="/report/held"');
    expect(booked).toContain('href="/appointments"');
    expect(booked).toContain(t("answersSent"));
    expect(booked).not.toContain(t("removeDraft"));
    // Said once: not a second time among the answers.
    expect(html.replace(booked, "")).not.toContain("ZQSAID-held");
  });
});

describe("answers that two booked visits hold", () => {
  const shared = (more: Partial<RecordAppointment>) =>
    log({
      appointments: [
        visit("Two", "2027-02-02", {
          status: "confirmed",
          note: null,
          submissionId: "held",
          hasReport: true,
          ...more,
        }),
        visit("One", "2027-02-01", {
          status: "confirmed",
          note: null,
          submissionId: "held",
          hasReport: true,
        }),
      ],
      // What the answers say of themselves can only be true of one of the two.
      intakes: [answers("held", { live: true, reviewed: true, awaitsPayment: true })],
    });
  const rowOf = (html: string, doctor: string) =>
    html.split('<article class="booked-row">').find((row) => row.includes(doctor))!;

  it("says in each visit whether its own doctor has checked them", () => {
    const html = shared({ reviewed: true });
    expect(rowOf(html, "Dr Two")).toContain(`>${t("reviewed")}<`);
    expect(rowOf(html, "Dr One")).toContain(`>${t("notReviewed")}<`);
    expect(rowOf(html, "Dr One")).not.toContain(`>${t("reviewed")}<`);
  });

  it("says in each visit whether its own doctor has them, or payment is still missing", () => {
    const html = shared({ awaitsPayment: true });
    expect(rowOf(html, "Dr Two")).toContain(`>${t("answersSaved")}<`);
    expect(rowOf(html, "Dr One")).toContain(`>${t("answersSent")}<`);
  });
});

describe("the titles of the health record", () => {
  /** The level of every title, in the order of the page. */
  const levels = (html: string) =>
    [...html.matchAll(/<h([1-6])/g)].map(([, level]) => Number(level));
  const withReports: Partial<PatientRecord> = {
    ...full,
    appointments: full.appointments!.map((entry) => ({
      ...entry,
      report: entry.status === "completed" ? report("ZQCOUGH") : null,
    })),
  };

  it.each([
    { page: "the health records page", oldestFirst: false, group: 2 },
    { page: "the profile", oldestFirst: true, group: 3 },
  ])("go down one step at a time on $page", ({ oldestFirst, group }) => {
    const found = levels(log(withReports, { oldestFirst }));
    expect(found[0]).toBe(group);
    expect(Math.min(...found)).toBe(group);
    found.slice(1).forEach((level, index) => {
      expect(level).toBeLessThanOrEqual(found[index]! + 1);
    });
    // The parts of a report stand under the row they belong to, never beside it.
    const html = log(withReports, { oldestFirst });
    for (const row of html.split(/<details class="visit-row"/).slice(1)) {
      const [title, ...parts] = levels(row.split("</details></div></details>")[0]!);
      expect(parts.length).toBeGreaterThan(0);
      expect(parts.every((level) => level === title! + 1)).toBe(true);
    }
  });
});

describe("a past visit as a row", () => {
  it("opens the newest one only, in both directions", () => {
    expect(rows(log(full)).map((row) => row.open)).toEqual([true, false]);
    expect(rows(log(full, { oldestFirst: true })).map((row) => row.open)).toEqual([
      false,
      true,
    ]);
  });

  it("says closed when, why, with whom, and how many medicines, but names none", () => {
    const html = log({
      appointments: [
        visit("One", "2026-11-01", {
          report: report("ZQCOUGH"),
          prescription: {
            version: 1,
            issuedAt: day("2026-11-01"),
            items: [medicine("ZQTABLET"), medicine("ZQSYRUP")],
          },
        }),
      ],
    });
    const [row] = rows(html);
    expect(row!.text).toContain("ZQCOUGH");
    expect(row!.text).toContain("Nov 1, 2026");
    expect(row!.text).toContain("Dr One");
    expect(row!.text).toContain("Cardiologist");
    expect(row!.text).toContain("Medicines: 2");
    for (const kept of ["ZQTABLET", "ZQSYRUP", "ZQFOUND", "ZQNOTES", "ZQNEXT"]) {
      expect(row!.text).not.toContain(kept);
      expect(html).toContain(kept);
    }
  });

  it("says closed that a prescription was withdrawn, and nothing when there was none", () => {
    const withdrawn = { version: 2, issuedAt: day("2026-11-02"), items: [] };
    const [row] = rows(
      log({ appointments: [visit("One", "2026-11-01", { prescription: withdrawn })] }),
    );
    expect(row!.text).toContain("Prescription withdrawn on");
    expect(row!.text).toContain("Nov 2, 2026");
    const [none] = rows(log({ appointments: [visit("One", "2026-11-01")] }));
    expect(none!.text).not.toContain("Prescription");
    expect(none!.text).not.toContain("Medicines");
  });

  it("has one heading and no link or button in what is pressed", () => {
    for (const row of rows(log(full))) {
      expect(row.html.match(/<h[1-6]/g)).toHaveLength(1);
      expect(row.html).not.toMatch(/<(a|button|input)\b/);
    }
  });

  it("says who wrote it, then what was found, what is next, and the notes last", () => {
    const html = log({ appointments: [visit("One", "2026-11-01")] });
    inOrder(html, [
      "</summary>",
      "Written by <bdi>Dr One</bdi>",
      "ZQFOUND-One",
      "ZQNEXT-One",
      "ZQNOTES-One",
    ]);
  });

  it("keeps the doctor's name in one piece where the language runs the other way", () => {
    for (const locale of LOCALES) {
      const html = log({ appointments: [visit("One", "2026-11-01")] }, { locale });
      const [before, after] = translator(locale)("writtenBy").split("{doctor}");
      expect(html).toContain(`<p class="muted">${before}<bdi>Dr One</bdi>${after}</p>`);
    }
  });

  it("has its texts in every language", () => {
    for (const locale of LOCALES) {
      const say = translator(locale);
      const html = log(
        {
          appointments: [
            visit("One", "2026-11-01", {
              prescription: {
                version: 1,
                issuedAt: day("2026-11-01"),
                items: [medicine("ZQTABLET")],
              },
            }),
          ],
        },
        { locale },
      );
      expect(html).toContain(say("pastVisits"));
      expect(html).toContain(say("medicineCount").replace("{count}", "1"));
      expect(html).not.toMatch(/\{(doctor|count|date)\}/);
    }
  });
});

describe("a complaint that could not be traced to what the patient said", () => {
  const untraced = (): ReportContent => {
    const content = report("ZQGUESS");
    return {
      ...content,
      items: content.items.map((item) => ({ ...item, verified: false })),
    };
  };
  const mark = `>${t("notSure")}<`;

  it.each(["patient", "doctor"] as const)(
    "is marked in the closed row that a %s reads",
    (audience) => {
      const closed = (content: ReportContent) =>
        rows(
          renderToStaticMarkup(
            createElement(RecordCard, {
              entry: { ...visit("One", "2026-11-01"), report: content },
              locale: "en",
              audience,
            }),
          ),
        )[0]!.html;
      expect(closed(untraced())).toContain(mark);
      expect(closed(report("ZQSURE"))).not.toContain(mark);
    },
  );

  it("is marked beside the title of the answers, before the summary is opened", () => {
    const shown = (content: ReportContent) =>
      log({
        intakes: [answers("draft", { status: "ready", sent: false, report: content })],
      }).split("<details")[0]!;
    expect(shown(untraced())).toContain(mark);
    expect(shown(report("ZQSURE"))).not.toContain(mark);
  });
});

describe("a past visit as a doctor reads it", () => {
  const words = "mujhe pet mein dard hai";
  const card = (english: Record<string, string>) =>
    renderToStaticMarkup(
      createElement(RecordCard, {
        entry: {
          ...visit("One", "2026-11-01"),
          report: report(words, "roman_ur"),
          english,
        },
        locale: "en",
        audience: "doctor",
      }),
    );

  it("says closed that a computer made the English, and what only the English names", () => {
    const [row] = rows(card({ [words]: "I have an ulcer" }));
    expect(row!.text).toContain("I have an ulcer");
    expect(row!.text).toContain("Translated by computer");
    expect(row!.text).toContain("The translation names ulcer.");
  });

  it("keeps the patient's words while there is no English", () => {
    const [row] = rows(card({}));
    expect(row!.text).toContain(words);
    expect(row!.text).toContain("Not in English yet");
  });
});

describe("the box on the patient", () => {
  const facts = (props: Partial<Parameters<typeof PersonFacts>[0]>) =>
    renderToStaticMarkup(
      createElement(PersonFacts, {
        dateOfBirth: "1990-05-01",
        knownConditions: "ZQKNOWN",
        locale: "en",
        ...props,
      }),
    );

  it("says whose words the known conditions are", () => {
    expect(facts({})).toContain(t("conditionsYours"));
    expect(facts({ audience: "doctor" })).toContain("As the patient wrote them.");
    expect(facts({})).toContain("May 1, 1990");
  });

  it("tells a doctor nothing written from closed", () => {
    const empty = facts({ audience: "doctor", knownConditions: "" });
    expect(empty).toContain("Not given");
    expect(empty).not.toContain("As the patient wrote them.");
    const closed = facts({ audience: "doctor", knownConditions: null });
    expect(closed).toContain("Shown only until the appointment ends.");
    expect(closed).not.toContain("Not given");
  });

  it("tells a patient that nothing is written, which is not the same as none", () => {
    const html = facts({ knownConditions: "", dateOfBirth: null });
    expect(html).toContain(t("conditionsNone"));
    expect(html).not.toContain(t("dateOfBirth"));
  });
});
