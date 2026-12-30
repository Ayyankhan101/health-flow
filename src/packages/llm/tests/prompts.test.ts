import { describe, expect, it } from "vitest";
import {
  buildExtractionUserMessage,
  systemPromptFor,
  type ExtractionRequest,
} from "../index";

const SLOTS = [
  { key: "chief_complaint", kind: "text" },
  { key: "onset", kind: "text" },
  { key: "severity", kind: "scale" },
] as ExtractionRequest["allowedSlots"];

const request = (
  questionId: string,
  slot: string,
  utterance: string,
  alreadyProvided: ExtractionRequest["alreadyProvided"] = [],
): ExtractionRequest => ({
  utterance,
  locale: "en",
  templateId: "general",
  question: { id: questionId, slot: slot as never, kind: "text", text: "A question?" },
  allowedSlots: SLOTS,
  alreadyProvided,
});

describe("reading the answer to one question", () => {
  it("tells the model what each line is for, and to use another line when that fits", () => {
    const base = request("general.onset", "onset", "two days");
    const message = JSON.parse(
      buildExtractionUserMessage({
        ...base,
        allowedSlots: [{ key: "onset", kind: "text", asks: "When did it start?" }],
      }),
    ) as { allowed_slots: { key: string; asks: string }[] };
    expect(message.allowed_slots[0]).toMatchObject({
      key: "onset",
      asks: "When did it start?",
    });
    expect(systemPromptFor(base)).toMatch(/another allowed slot/i);
    expect(systemPromptFor(base)).toMatch(/never diagnose/i);
  });
});

describe("the English a doctor reads", () => {
  it("gives the meaning of an expression, in the first description and in an answer", () => {
    const answer = request("general.onset", "onset", "x");
    for (const asked of [answer, { ...answer, task: "extract_all" as const }]) {
      const prompt = systemPromptFor(asked);
      expect(prompt).toMatch(/not its separate words/);
      // Each names the heart and means feeling sick.
      for (const words of ["زړه بدېدل", "دل خراب"]) expect(prompt).toContain(words);
    }
  });

  it("shows expressions as patients say them, and keeps the value in English", () => {
    const answer = request("general.onset", "onset", "x");
    for (const asked of [answer, { ...answer, task: "extract_all" as const }]) {
      const prompt = systemPromptFor(asked);
      // The real model read these word by word when it knew only the dictionary form.
      for (const words of ["زړه مې بدېږي", "dil ghabrata hai"])
        expect(prompt).toContain(words);
      expect(prompt).toMatch(/not palpitations/);
      expect(prompt).toMatch(/always in English/);
    }
  });

  it.each([
    "زما په خېټه کې درد دی او زړه مې بدېږي",
    "زړه مي بديږي",
    "سهار مې زړه بدېږي",
    "زړه مې ډېر بدېږي",
    "زړه بدوالی لرم",
  ])("points to a Pashto expression that the model misreads: %s", (said) => {
    const message = JSON.parse(
      buildExtractionUserMessage(request("general.onset", "onset", said)),
    ) as { expressions: { said: string; means: string }[] };
    expect(message.expressions).toEqual([
      { said: expect.stringMatching(/^زړه.*بد/), means: "nausea" },
    ]);
    expect(said).toContain(message.expressions[0]!.said);
  });

  // The real model gave, among others, "is vomiting" for a cough, "a runny nose" for
  // loose stools, "chest" for the throat and "menstruation" for urine.
  it.each([
    ["زما زوی تبه لري او ټوخېږي", "ټوخېږي", "cough"],
    ["وچ ټوخی لرم", "ټوخی", "cough"],
    ["ټوخيږم", "ټوخيږم", "cough"],
    ["کانګې کوم", "کانګې", "vomiting"],
    ["نس ناستی مې دی", "نس ناستی", "loose stools"],
    ["نس ناسته نه لرم", "نس ناسته", "loose stools"],
    ["ستونی مې خوږېږي", "ستونی", "throat"],
    ["د متیازو پر مهال سوځښت لرم", "متیازو", "urine"],
    ["تشې متیازې مې سوځي", "تشې متیازې", "urine"],
    ["په ډکو متیازو کې وینه ده", "ډکو متیازو", "stool"],
    ["میاشتنی عادت مې وروسته شوی", "میاشتنی عادت", "menstrual period"],
    ["د شپې خولې کوم", "خولې کوم", "sweating"],
    ["زنګون مې درد کوي", "زنګون", "knee"],
    ["لاس مې پړسېدلی دی", "پړسېدلی", "swollen"],
    ["زنگون مې درد کوي", "زنگون", "knee"],
    ["زنګنونه مې درد کوي", "زنګنونه", "knee"],
    ["د زنګنو درد لرم", "زنګنو", "knee"],
    ["په کانګو کې مې وینه وه", "کانګو", "vomiting"],
  ])("gives the meaning of a Pashto symptom word: %s", (utterance, said, means) => {
    const message = JSON.parse(
      buildExtractionUserMessage(request("general.onset", "onset", utterance)),
    ) as { expressions?: unknown };
    expect(message.expressions).toEqual([{ said, means }]);
  });

  it.each([
    "زما په زړه کې درد دی",
    "زما زړه درد کوي او بدن مې درد کوي",
    "زړه مې نه بدېږي",
    // Words that only look like one of those above.
    "د خولې کونج مې ټپي دی",
    "خولې کوچني زخمونه لري",
    "وینه مې د خولې کوي",
    "وینه مې له خولې راځي",
    "ډېر زنګونه مې وکړل",
    "لویې متیازې",
    "د کانګو ویروس",
    "کانگو وائرس کا ڈر ہے",
    "کانگریس",
    "اِمتیاز صاحب نے بھیجا ہے",
    "ایک ستون سے ٹکر لگی",
    "یوه ستونزه لرم",
    "two days",
  ])("points to nothing when the words mean what they say: %s", (said) => {
    const message = buildExtractionUserMessage(request("general.onset", "onset", said));
    expect(message).not.toContain('"expressions"');
  });

  it("tells the model to use the meaning it is given", () => {
    const answer = request("general.onset", "onset", "x");
    for (const asked of [answer, { ...answer, task: "extract_all" as const }])
      expect(systemPromptFor(asked)).toMatch(/"expressions"[^.]*means/);
  });

  it("always has a main complaint, also when its parts fill other lines", () => {
    const opening = {
      ...request("general.onset", "onset", "x"),
      task: "extract_all" as const,
    };
    expect(systemPromptFor(opening)).toMatch(/Always fill "chief_complaint"/);
  });
});

describe("whether the question was answered", () => {
  it("is asked of the model", () => {
    expect(systemPromptFor(request("general.onset", "onset", "x"))).toContain(
      '"answered":true|false',
    );
  });

  it("counts any illness of a relative as an answer about the family", () => {
    expect(systemPromptFor(request("general.onset", "onset", "x"))).toMatch(
      /any illness of a relative answers it/,
    );
  });

  it("keeps an illness and a symptom that are said along the way", () => {
    const prompt = systemPromptFor(request("general.onset", "onset", "x"));
    expect(prompt).toMatch(/"I take X for Y"[^.]*Y goes in past_conditions/);
    expect(prompt).toMatch(/bad sleep/);
  });
});

describe("buildExtractionUserMessage layout (keeps the model's prompt cache useful)", () => {
  it("starts with the part that never changes and ends with the patient's own words", () => {
    const message = buildExtractionUserMessage(
      request("general.onset", "onset", "two days"),
    );
    const order = [
      "task",
      "locale",
      "template",
      "allowed_slots",
      "question",
      "already_provided",
      "patient_utterance",
    ];
    const positions = order.map((key) => message.indexOf(`"${key}"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("is byte-identical up to the current question, whatever that question is", () => {
    const a = buildExtractionUserMessage(request("general.onset", "onset", "two days"));
    const b = buildExtractionUserMessage(
      request("general.severity", "severity", "7", [
        { slot: "onset" as never, value: "two days" },
      ]),
    );
    const cut = a.indexOf('"question"');
    expect(cut).toBeGreaterThan(0);
    expect(b.slice(0, cut)).toBe(a.slice(0, cut));
    // ...and that shared beginning includes the long slot list, which is the point.
    expect(a.slice(0, cut)).toContain('"allowed_slots"');
  });

  it("still carries every field a provider needs", () => {
    const parsed = JSON.parse(
      buildExtractionUserMessage(
        request("general.onset", "onset", "two days", [
          { slot: "chief_complaint" as never, value: "headache" },
        ]),
      ),
    ) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(
      [
        "allowed_slots",
        "already_provided",
        "locale",
        "patient_utterance",
        "question",
        "task",
        "template",
      ].sort(),
    );
    expect(parsed.patient_utterance).toBe("two days");
  });
});
