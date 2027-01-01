import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { errorText, translator } from "@/i18n/app";
import type { Draft } from "@/lib/server/intake";
import type { DoctorQuestions } from "@/lib/server/questions";
import type { ReportContent, ReportEntry } from "@/lib/server/reports";
import {
  EMERGENCY_COPY,
  getTemplate,
  OPENING_QUESTION,
  URGENT_COPY,
} from "@/packages/clinical-protocol";
import DoctorReport from "../DoctorReport";
import DraftBlocks from "../DraftBlocks";
import Intake from "../Intake";
import PatientReport from "../PatientReport";
import QuestionsForm from "../QuestionsForm";
import { useReadAloud } from "../ReadAloud";
import RecordCard from "../RecordCard";
import RecordIntake from "../RecordIntake";
import ReportForm from "../ReportForm";
import ReportLines from "../ReportLines";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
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
  pass: null,
};
/** The same draft once every question is answered. */
const ready: Draft = { ...draft, status: "ready", question: null, progress: null };
const visit = {
  id: "visit",
  doctorName: "Dr. Bilal",
  specialty: "Gynecologist",
  when: "Monday",
  picked: false,
  payBy: null,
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

  it("warns a doctor that a question never asked is not a no", () => {
    const content: ReportContent = {
      ...summary,
      items: [...summary.items, { ...line("allergies", null), asked: false }],
    };
    expectInOrder(blocks({ content, viewer: "doctor" }), [
      t("notMentioned"),
      "<li>Severity",
      "Not asked. This does not mean “none”:",
      "<li>Allergies",
    ]);
    expect(blocks({ content })).not.toContain("Not asked");
    expect(blocks({ viewer: "doctor" })).not.toContain("Not asked");
  });

  it("says so too where the doctor corrects lines and compares with the first draft", () => {
    const content: ReportContent = {
      ...summary,
      items: [...summary.items, { ...line("allergies", null), asked: false }],
    };
    const screens = [
      renderToStaticMarkup(createElement(ReportLines, { content, locale: "en" })),
      renderToStaticMarkup(
        createElement(ReportForm, {
          content,
          version: 2,
          saveUrl: "/save",
          reviewed: false,
        }),
      ),
    ];
    for (const html of screens) {
      const [severity, allergies] = [html.indexOf("Severity"), html.indexOf("Allergies")];
      expect(html.slice(severity, allergies)).toContain(`${t("missing")}</span>`);
      expect(html.slice(allergies)).toContain("Not asked</span>");
      expect(html.slice(allergies)).not.toContain(`${t("missing")}</span>`);
    }
  });

  it("speaks of the patient when a doctor reads it", () => {
    expect(blocks({ viewer: "doctor" })).toContain("The patient&#x27;s own words");
  });
});

describe("the voice of the questions", () => {
  // SPEECH_PROVIDER without a voice: nothing would set the phone back afterwards.
  it.each([
    [false, "auto"],
    [true, "play-and-record"],
  ])("changes the sound of the phone only when it speaks: %s", (available, type) => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession });
    let voice: ReturnType<typeof useReadAloud> | undefined;
    const Page = () => {
      voice = useReadAloud("en", available, null, false);
      return null;
    };
    try {
      renderToStaticMarkup(createElement(Page));
      voice!.giveWay();
      expect(audioSession.type).toBe(type);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("answers in the health record", () => {
  const entry: Parameters<typeof RecordIntake>[0]["entry"] = {
    submissionId: draft.submissionId,
    status: "submitted",
    startedAt: new Date("2026-12-28T09:00:00.000Z"),
    submittedAt: new Date("2026-12-28T09:10:00.000Z"),
    report: summary,
    words: null,
    sent: false,
    live: false,
    awaitsPayment: false,
    reviewed: false,
  };
  const shown = (props: Partial<typeof entry>) =>
    renderToStaticMarkup(
      createElement(RecordIntake, { entry: { ...entry, ...props }, locale: "en" }),
    );

  it("can be removed in any state, until a doctor has had them", () => {
    for (const status of ["in_progress", "ready", "submitted", "discarded"] as const) {
      expect(shown({ status })).toContain(t("removeDraft"));
    }
    expect(shown({ sent: true })).not.toContain(t("removeDraft"));
  });

  it("are picked up where the patient left them until they are saved", () => {
    for (const status of ["in_progress", "ready"] as const) {
      expect(shown({ status })).toContain(`href="/intake">${t("continueAnswers")}`);
    }
    expect(shown({})).toContain(
      `href="/report/${draft.submissionId}">${t("openAnswers")}`,
    );
  });

  it("are not called sent while the doctor cannot open them, because the visit is not paid", () => {
    const paid = shown({ sent: true, live: true });
    expect(paid).toContain(t("answersSent"));
    expect(paid).toContain(t("notReviewed"));
    const unpaid = shown({ sent: true, live: true, awaitsPayment: true });
    expect(unpaid).toContain(t("answersSaved"));
    expect(unpaid).not.toContain(t("answersSent"));
    expect(unpaid).not.toContain(t("notReviewed"));
    expect(unpaid).not.toContain(t("removeDraft"));
  });
});

describe("the finished summary", () => {
  const nobody = {
    appointmentId: null,
    doctorName: null,
    sent: false,
    awaitsPayment: false,
    canPay: false,
    reviewed: false,
  };
  const withDoctor = {
    ...nobody,
    appointmentId: "visit",
    doctorName: "Dr. Bilal",
    sent: true,
  };
  const page = (props: Partial<Parameters<typeof PatientReport>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(PatientReport, {
        submissionId: draft.submissionId,
        status: "submitted",
        version: 2,
        content: summary,
        holder: nobody,
        consented: true,
        pass: "pass",
        onSaved: () => {},
        locale: "en",
        ...props,
      }),
    );
  it("can be sent to the doctor it is for, by name and time", () => {
    const html = page({ sendTo: visit });
    expectInOrder(html, ["Dr. Bilal</b> · Monday", "Send to Dr. Bilal</button>"]);
    expect(html).not.toContain(t("findDoctorWithReport"));
    // This visit was not chosen by the patient, so another one can be booked instead.
    expect(page({ sendTo: { ...visit, picked: true } })).toContain(
      t("findDoctorWithReport"),
    );
  });

  it("lets the patient change every line, the main complaint too, or answer a missing one", () => {
    const html = page();
    expect(html).toContain(`${t("change")}: Main complaint`);
    expect(html).toContain(`${t("change")}: How long`);
    expect(html).toContain(`${t("answerNow")}: `);
  });

  it("says that it is saved while no doctor has it, and offers to book one", () => {
    const html = page();
    expect(html).toContain(t("submitted"));
    expect(html).toContain(`disabled="">${t("saveChanges")}`);
    expect(html).toContain(t("findDoctorWithReport"));
    expect(page({ holder: withDoctor })).not.toContain(t("submitted"));
    expect(page({ status: "discarded" })).not.toContain(t("submitted"));
  });

  it("leads to the files from earlier visits while it can still be changed", () => {
    expect(page()).toContain('href="/records#files"');
    expect(page({ holder: withDoctor })).toContain(t("filesLink"));
    const reviewed = page({ holder: { ...withDoctor, reviewed: true } });
    expect(reviewed).not.toContain("#files");
  });

  it("does not go back to the questions, which are closed once it is saved", () => {
    expect(page() + page({ sendTo: visit })).not.toContain('href="/intake');
  });

  it("can be changed after sending, but not removed", () => {
    const html = page({ holder: withDoctor });
    expect(html).toContain(t("answersSent"));
    expect(html).toContain(`${t("change")}: How long`);
    // Nothing to send until a line changes.
    expect(html).toContain(`disabled="">${t("sendChanges")}`);
    expect(html).not.toContain(t("removeDraft"));
    expect(page()).toContain(t("removeDraft"));
  });

  it("is not called sent while the doctor cannot open it, because it is not paid", () => {
    const html = page({ holder: { ...withDoctor, awaitsPayment: true, canPay: true } });
    expect(html).toContain(t("answersSaved"));
    expect(html).toContain("Dr. Bilal");
    expect(html).toContain(t("saveChanges"));
    expect(html).not.toContain(t("answersSent"));
    expect(html).not.toContain(t("sendChanges"));
    // Also after a warning, which keeps the patient here instead of on the payment page.
    expect(html).toContain('href="/appointments/visit"');
    expect(page({ holder: withDoctor })).not.toContain('href="/appointments/visit"');
  });

  it("does not offer to pay for a visit that is over", () => {
    const html = page({ holder: { ...withDoctor, awaitsPayment: true } });
    expect(html).toContain(t("answersSaved"));
    expect(html).not.toContain(t("stepPay"));
  });

  it("can only be read once a doctor has checked it, or a newer one took its place", () => {
    const checked = page({ holder: { ...withDoctor, reviewed: true } });
    expect(checked).toContain(t("err_already_reviewed"));
    expect(checked).not.toContain("<button");
    const old = page({ status: "discarded" });
    expect(old).not.toContain(t("change"));
    expect(old).toContain(t("removeDraft"));
  });

  it("asks for permission when the patient has not given it", () => {
    expect(page()).not.toContain('type="checkbox"');
    expect(page({ consented: false })).toContain('type="checkbox"');
  });
});

describe("the summary on the doctor's page", () => {
  const corrected: ReportContent = {
    ...summary,
    items: summary.items.map((item) =>
      item.slot === "duration"
        ? { ...item, correction: { from: "2 days", reason: "Asked again" } }
        : item,
    ),
  };
  const page = (props: Partial<Parameters<typeof DoctorReport>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(DoctorReport, {
        appointmentId: "visit",
        report: {
          content: summary,
          original: summary,
          english: {},
          canTranslate: true,
          reviewed: false,
          version: 2,
        },
        ...props,
      }),
    );
  const report = {
    content: corrected,
    original: summary,
    english: {},
    canTranslate: true,
    reviewed: true,
    version: 3,
  };

  it("comes first, then the review, with corrections and the first draft closed", () => {
    const html = page();
    expectInOrder(html, [
      "<mark>My lower belly hurts</mark>",
      "The patient&#x27;s own words",
      ">Mark as reviewed</button>",
      "<summary>Correct a line</summary>",
      "<summary>First AI draft</summary>",
    ]);
    expect(html).not.toContain("<details open");
  });

  it("has one form for the review and the corrections, so none is left behind", () => {
    const html = page();
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expectInOrder(form, [
      '<button type="submit"',
      ">Mark as reviewed</button>",
      "<summary>Correct a line</summary>",
      "<textarea",
    ]);
  });

  it("is not marked as reviewed a second time", () => {
    expect(page({ report })).not.toContain(">Mark as reviewed</button>");
    expect(page({ report })).toContain("Reviewed by doctor");
  });

  it("shows what a doctor corrected, and why, beside the line", () => {
    const html = page({ report });
    expectInOrder(html, [
      "Since Friday</dd>",
      "Corrected from “2 days”. Reason: Asked again",
      "The patient&#x27;s own words",
    ]);
    expect(page()).not.toContain("Corrected from");
  });
});

describe("a summary in another language, on the doctor's page", () => {
  const words = "Mujhe jumay se pet mein dard hai";
  const content: ReportContent = {
    ...summary,
    locale: "roman_ur",
    originalWords: [words],
    items: [
      line("chief_complaint", "Belly pain", "pet mein dard"),
      line("duration", "jumay se", "jumay se"),
    ],
  };
  const page = (english: Record<string, string>, canTranslate = true) =>
    renderToStaticMarkup(
      createElement(DoctorReport, {
        appointmentId: "visit",
        report: {
          content,
          original: content,
          english,
          canTranslate,
          reviewed: false,
          version: 2,
        },
      }),
    );
  const button = ">Translate to English</button>";

  it("shows the English first, says a computer made it, and keeps the words under it", () => {
    const html = page({
      [words]: "I have had belly pain since Friday",
      "jumay se": "Since Friday",
    });
    expectInOrder(html, [
      "Since Friday</dd>",
      "“jumay se”",
      "Translated by computer",
      "The patient&#x27;s own words",
      "I have had belly pain since Friday",
      "<mark>jumay se</mark>",
    ]);
    // Once for the line and once for the full words.
    expect(html.split("Translated by computer")).toHaveLength(3);
    expect(html).not.toContain("Not in English yet");
    expect(html).not.toContain(button);
  });

  it("offers to translate what is missing", () => {
    const html = page({});
    expect(html).toContain("Not in English yet");
    expect(html).toContain(button);
    expect(html).not.toContain("Translated by computer");
  });

  it("offers no button when no service can translate", () => {
    const html = page({}, false);
    expect(html).toContain("Not in English yet");
    expect(html).not.toContain(button);
  });

  it("warns when only the translation names an illness", () => {
    const html = page({
      [words]: "I have an ulcer since Friday",
      "jumay se": "Since Friday",
    });
    expect(html).toContain(
      "The translation names ulcer. The patient&#x27;s words may not.",
    );
  });

  it("is the same in the patient's history", () => {
    const entry = {
      appointmentId: "visit",
      startsAt: new Date("2026-12-28T09:00:00.000Z"),
      doctorName: "Dr. Bilal",
      specialty: "Gastroenterologist",
      registrationNumber: "TEST-1",
      patientName: "Patient",
      report: content,
      note: null,
      prescription: null,
    };
    const card = (
      english: Record<string, string>,
      audience: "doctor" | "patient",
      canTranslate = true,
    ) =>
      renderToStaticMarkup(
        createElement(RecordCard, {
          entry: { ...entry, english },
          locale: "en",
          audience,
          canTranslate,
        }),
      );
    expect(card({}, "doctor")).toContain(button);
    expect(card({}, "doctor", false)).not.toContain(button);
    expect(card({ [words]: "Belly pain", "jumay se": "Friday" }, "doctor")).toContain(
      "Translated by computer",
    );
    const patient = card({ [words]: "Belly pain" }, "patient");
    expect(patient).not.toContain("Translated by computer");
    expect(patient).not.toContain(button);
    // The report belongs to the patient, so only the patient reads "your".
    expect(patient).toContain("<summary>Your symptom report</summary>");
    expect(card({}, "doctor")).toContain("<summary>Symptom report</summary>");
  });
});

describe("the prescription on a record card", () => {
  // On a phone each medicine stands on its own, and every value needs its name beside it.
  it.each(["en", "ur"] as const)("names every value of a medicine (%s)", (locale) => {
    const t = translator(locale);
    const html = renderToStaticMarkup(
      createElement(RecordCard, {
        locale,
        entry: {
          appointmentId: "visit",
          startsAt: new Date("2026-12-28T09:00:00.000Z"),
          doctorName: "Dr. Bilal",
          specialty: "Dentist",
          registrationNumber: "TEST-1",
          patientName: "Patient",
          report: null,
          note: null,
          prescription: {
            version: 1,
            issuedAt: new Date("2026-12-28T09:20:00.000Z"),
            items: [
              {
                medicine: "Test tablet",
                dose: "1 tablet",
                frequency: "Once a day",
                duration: "5 days",
              },
            ],
          },
        },
      }),
    );
    for (const [key, value] of [
      ["medicine", "Test tablet"],
      ["dose", "1 tablet"],
      ["frequency", "Once a day"],
      ["duration", "5 days"],
    ] as const) {
      // The value has its own direction: beside an Urdu label, "1 tablet" lost its "1".
      expect(html).toContain(
        `<td data-label="${t(key)}"><span dir="auto">${value}</span></td>`,
      );
    }
    // Nothing was written here, so a phone does not show an empty line for it.
    expect(html).toContain(`data-label="${t("instructions")}"></td>`);
  });
});

describe("the three windows of the intake", () => {
  /** The title, which step the bar marks, and the parts that belong to one window only. */
  const windowOf = (html: string) => ({
    title: /<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1],
    step: /aria-current="step"[^>]*><span[^>]*>(\d)</.exec(html)?.[1],
    ownWordsBox: html.includes(`aria-label="${t("ownWords")}"`),
    question: html.includes('id="follow-up-answer"'),
    summary: html.includes('class="summary"'),
  });

  it("opens with the patient's own words and nothing else", () => {
    expect(windowOf(intake({ initial: null }))).toEqual({
      title: t("intakeTitle"),
      step: "1",
      ownWordsBox: true,
      question: false,
      summary: false,
    });
  });

  it("then asks one question at a time, without the summary", () => {
    const html = intake();
    expect(windowOf(html)).toEqual({
      title: t("questionsTitle"),
      step: "2",
      ownWordsBox: false,
      question: true,
      summary: false,
    });
    expectInOrder(html, [t("questionsTitle"), "Question 2 of 9", question.text.en]);
    expect(html).not.toContain(t("approveAndSave"));
  });

  it("then shows the summary to check, once every question is answered", () => {
    expect(windowOf(intake({ initial: ready }))).toEqual({
      title: t("reviewDetails"),
      step: "3",
      ownWordsBox: false,
      question: false,
      summary: true,
    });
  });

  it("takes files from earlier visits below the summary, and only there", () => {
    const html = intake({ initial: ready, fileCount: 2 });
    expectInOrder(html, [
      'class="summary"',
      t("filesTitle"),
      t("filesSaved").replace("{n}", "2"),
      t("approveAndSave"),
    ]);
    for (const initial of [null, draft]) {
      expect(intake({ initial })).not.toContain('type="file"');
    }
  });

  it("sends an approved summary to the doctor, by name and time, or only saves it", () => {
    expectInOrder(intake({ initial: ready, appointment: visit }), [
      "Dr. Bilal</b> · Monday",
      t("blockWordsTitle"),
      t("removeDraft"),
      "Approve and send to Dr. Bilal</button>",
    ]);
    const alone = intake({ initial: ready });
    expect(alone).toContain(`${t("approveAndSave")}</button>`);
    expect(alone).not.toContain("/report/");
  });

  it("asks for a missing permission beside the button that needs it, in every window", () => {
    for (const initial of [null, draft, ready]) {
      expect(intake({ initial, consented: false })).toContain('type="checkbox"');
      expect(intake({ initial })).not.toContain(t("consentLabel"));
    }
  });

  it("keeps a warning on top of the questions and of the summary", () => {
    const urgent = { ruleId: "test", severity: "urgent" } as const;
    const emergency = { ruleId: "test", severity: "emergency" } as const;
    expectInOrder(intake({ initial: { ...draft, redFlag: urgent } }), [
      URGENT_COPY.en.title,
      question.text.en,
    ]);
    expectInOrder(intake({ initial: { ...ready, redFlag: emergency } }), [
      EMERGENCY_COPY.en.title,
      'href="tel:',
      'class="summary"',
    ]);
  });

  it("says why a question is asked a second time", () => {
    expect(intake()).not.toContain(t("askedAgain"));
    expect(intake({ initial: { ...draft, askedAgain: true } })).toContain(
      t("askedAgain"),
    );
  });

  it("lets the patient change each answer while checking, and the first words at any time", () => {
    const html = intake({ initial: ready });
    expect(html).toContain(`${t("change")}: How long`);
    expect(html).toContain(`${t("answerNow")}: `);
    // The main problem starts everything else, so it is not asked again by itself.
    expect(html).not.toContain(`${t("change")}: Main complaint`);
    for (const page of [html, intake()]) {
      expect(page).toContain(t("editWords"));
      expect(page).toContain(t("removeDraft"));
    }
    expect(intake()).not.toContain(`${t("change")}: `);
  });

  it("says when a draft from an earlier visit was started, and with which words", () => {
    const resumed = intake({ initialStarted: "Sunday" });
    expectInOrder(resumed, [`${t("startedOn")} Sunday`, "My lower belly hurts since"]);
    expect(intake()).not.toContain(t("startedOn"));
  });

  it("leaves a summary read elsewhere without buttons", () => {
    expect(blocks()).not.toContain("<button");
  });

  it("says which language the microphone listens in", () => {
    expect(intake()).toContain("Listening in: English");
    expect(intake({ initial: null, locale: "ur" })).toContain(
      translator("ur")("listeningIn").replace("{language}", "اردو"),
    );
  });
});

describe("the visit that the intake is for", () => {
  const saved = {
    submissionId: "00000000-0000-4000-8000-000000000002",
    specialty: "Dentist",
    when: "Sunday",
    warning: null,
  };

  it("is confirmed on the page that booking opens, in any window", () => {
    for (const initial of [null, draft, ready]) {
      const html = intake({ initial, appointment: visit });
      expectInOrder(html, [t("booked"), "Dr. Bilal</b> · Monday"]);
      expect(html.includes(t("bookedNextStep"))).toBe(initial === null);
    }
  });

  it("can be refused when the page picked it, and is not called just booked", () => {
    const picked = { ...visit, picked: true };
    const away = `href="/intake?appointment=none">${t("somethingElse")}`;
    for (const initial of [null, ready]) {
      const html = intake({ initial, appointment: picked });
      expectInOrder(html, ["Dr. Bilal</b> · Monday", away]);
      expect(html).not.toContain(t("booked"));
      expect(intake({ initial, appointment: visit })).not.toContain(away);
    }
  });

  it("takes answers saved earlier, but only before new ones are begun", () => {
    const html = intake({ initial: null, appointment: visit, saved });
    expectInOrder(html, [
      t("savedAnswersTitle"),
      "Sunday",
      // To read them first. That page asks for the password.
      `href="/report/${saved.submissionId}?appointment=${visit.id}">${t("reportOpen")}`,
    ]);
    expect(html).toContain(t("sendSavedAnswers"));
    for (const initial of [draft, ready]) {
      expect(intake({ initial, appointment: visit, saved })).not.toContain(
        t("sendSavedAnswers"),
      );
    }
  });

  it("shows the warning of answers saved earlier before they are sent", () => {
    const { instruction } = EMERGENCY_COPY.en;
    const warned = { ...saved, warning: "emergency" as const };
    const html = intake({ initial: null, appointment: visit, saved: warned });
    expectInOrder(html, [instruction, t("savedAnswersTitle"), t("sendSavedAnswers")]);
    expect(intake({ initial: null, appointment: visit, saved })).not.toContain(
      instruction,
    );
    // Not over new answers, which are checked by themselves.
    expect(intake({ initial: draft, appointment: visit, saved: warned })).not.toContain(
      instruction,
    );
  });

  it("is not mixed up with the field that the questions were for", () => {
    const other = { ...visit, specialty: "Dentist" };
    const warning = t("otherFieldAnswered")
      .replace("{answered}", "Gynecologist")
      .replace("{booked}", "Dentist")
      .replace("{button}", t("editWords"));
    expect(warning).not.toContain("{");
    for (const initial of [draft, ready]) {
      const html = intake({ initial, appointment: other });
      expect(html).toContain(warning);
      expect(html).toContain(`>${t("editWords")}</button>`);
      expect(intake({ initial, appointment: visit })).not.toContain("Gynecologist");
      expect(intake({ initial, appointment: null })).toContain(
        `${t("questionsFor")} Gynecologist`,
      );
    }
  });

  it("is said to be closed, instead of leaving it out without a word", () => {
    for (const initial of [draft, ready]) {
      const html = intake({ initial, closed: "too_late_to_add_report" });
      expect(html).toContain(errorText("en", "too_late_to_add_report"));
      expect(intake({ initial })).not.toContain(
        errorText("en", "too_late_to_add_report"),
      );
    }
  });
});

describe("questions read aloud", () => {
  const controls = [`class="listen">${t("listen")}`, `${t("readQuestionsAloud")}</span>`];

  it("offers to hear the question, and to turn the voice off", () => {
    const html = intake({ readsAloud: true });
    for (const text of controls) expect(html).toContain(text);
  });

  it("can be turned off before the first question, and shows what it says", () => {
    const html = intake({ readsAloud: true, initial: null });
    for (const text of [...controls, OPENING_QUESTION.en]) expect(html).toContain(text);
  });

  it("shows nothing about it when there is no voice service", () => {
    const html = intake() + intake({ initial: null });
    for (const text of controls) expect(html).not.toContain(text);
  });
});

describe("a question in the doctor's own words", () => {
  const SMOKE = {
    en: "Do you smoke?",
    ur: "کیا آپ سگریٹ پیتے ہیں؟",
    roman_ur: "Kya aap cigarette peete hain?",
    ps: "ایا تاسو سګرټ څکوئ؟",
  };
  const content: ReportContent = {
    ...summary,
    questionTexts: { own_1: SMOKE },
    items: [...summary.items, line("own_1", "Ten a day")],
  };

  it("is the label of its answer on every screen", () => {
    const report = {
      content,
      original: content,
      english: {},
      canTranslate: false,
      reviewed: false,
      version: 1,
    };
    const screens = {
      patient: blocks({ content, locale: "ur" }),
      form: renderToStaticMarkup(
        createElement(ReportForm, {
          content,
          saveUrl: "",
          reviewed: false,
          version: 1,
        }),
      ),
      lines: renderToStaticMarkup(createElement(ReportLines, { content, locale: "en" })),
      doctor: renderToStaticMarkup(
        createElement(DoctorReport, { appointmentId: "a", report }),
      ),
    };
    expect(screens.patient).toContain(SMOKE.ur);
    for (const screen of ["form", "lines", "doctor"] as const) {
      expect(screens[screen], screen).toContain(SMOKE.en);
    }
    expect(Object.values(screens).join()).not.toContain("own_1");
  });

  const ready = [
    { key: "allergies" as const, text: { ...SMOKE, en: "Any allergies?" } },
    { key: "duration" as const, text: { ...SMOKE, en: "Since when?" } },
  ];
  const form = (props: Partial<DoctorQuestions> = {}) =>
    renderToStaticMarkup(
      createElement(QuestionsForm, {
        initial: {
          own: true,
          questions: [{ key: "own_1", text: SMOKE }, ready[0]!],
          ready,
          canTranslate: true,
          ...props,
        },
      }),
    );

  it("is listed for the doctor in all four languages, with what they can still add", () => {
    const html = form();
    expectInOrder(html, ["Question 1", ...Object.values(SMOKE), "Question 2"]);
    expect(html).toContain('<option value="duration">Since when?</option>');
    expect(html).not.toContain('<option value="allergies"');
    expect(html).toContain("Translate from English");
    // Nothing is changed yet, so there is nothing to confirm.
    expect(html).not.toContain("I have checked");
    expect(html).toContain("Use the standard questions");
  });

  it("cannot be put back to standard, or translated, where there is nothing for it", () => {
    const html = form({ own: false, canTranslate: false });
    expect(html).not.toContain("Use the standard questions");
    expect(html).not.toContain("Translate from");
  });
});
