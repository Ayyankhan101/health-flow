import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "@/db/testing";
import type { ExtractionResult } from "@/packages/clinical-protocol";
import { ExactAnswerLlmProvider, type LlmProvider } from "@/packages/llm";
import { grantConsent } from "../consent";
import { answerFollowUp, startIntake, type Draft } from "../intake";
import { aPatient } from "./fixtures";

type Updates = ExtractionResult["updates"];

/** A model that reads the turns as told, behind the same guard as the real one. */
function reads(...turns: Updates[]): LlmProvider {
  let turn = 0;
  return new ExactAnswerLlmProvider({
    id: "stub",
    extract: async () => ({ intent: "answer", updates: turns[turn++] ?? [] }),
  });
}

const COMPLAINT = "My head hurts badly.";
const COMPLAINT_READ: Updates = [
  { slot: "chief_complaint", value: "Bad headache", quote: "My head hurts badly" },
];
// Leaves the medicines as the first question.
const UP_TO_MEDICINES = "My head hurts badly for two days, 7 out of 10.";
const UP_TO_MEDICINES_READ: Updates = [
  ...COMPLAINT_READ,
  { slot: "duration", value: "2 days", quote: "two days" },
  { slot: "severity", value: 7, quote: "7" },
];
// Said when asked "How long has it been going on?", as a real patient did.
const RAMBLE = "My head hurts badly and my heart is beating fast";

const quoteOf = (draft: Draft, slot: string) =>
  draft.summary.items.find((entry) => entry.slot === slot)?.quote ?? undefined;

async function aPatientWhoConsented() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

beforeEach(async () => {
  await resetDatabase();
});

// Said in an order that the warning phrases do not hold; only the English line does.
const CHEST = "seene mein bahut dard hai";

describe("a warning that only the English line shows", () => {
  it("is raised by the first words, before any question is asked", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads([
      { slot: "chief_complaint", value: "Severe chest pain", quote: CHEST },
    ]);
    const draft = await startIntake(
      patientId,
      { description: CHEST, locale: "roman_ur" },
      model,
    );
    expect(draft.redFlag?.ruleId).toBe("chest_pain");
    expect(draft.question).toBeNull();
  });

  it("is raised by an answer, also one that is asked again", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(COMPLAINT_READ, [
      { slot: "associated_symptoms", value: "Severe chest pain", quote: CHEST },
    ]);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "roman_ur" },
      model,
    );
    expect(first.redFlag).toBeNull();
    const next = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: CHEST },
      model,
    );
    expect(next.redFlag?.ruleId).toBe("chest_pain");
    expect(next.question).toBeNull();
  });

  it.each([
    "No chest pain",
    "No fever or chest pain",
    "No nausea, sweating, or chest pain",
  ])("is not raised by a line that denies it: %s", async (value) => {
    const patientId = await aPatientWhoConsented();
    const model = reads([
      { slot: "chief_complaint", value: "Cough", quote: "khansi hai" },
      { slot: "associated_symptoms", value, quote: "dard nahi" },
    ]);
    const draft = await startIntake(
      patientId,
      { description: "khansi hai, seene mein dard nahi", locale: "roman_ur" },
      model,
    );
    expect(draft.redFlag).toBeNull();
  });
});

describe("where an answer is filed", () => {
  it.each([
    ["eight out of ten", 8, "8 / 10"],
    ["آٹھ", 8, "8 / 10"],
    ["زما په خیال اته", 8, "8 / 10"],
    // A score that the patient's words do not hold is the model's own.
    ["very badly", 9, undefined],
    ["eight hours", 3, undefined],
  ])("keeps the score of a description that says %s: %s", async (said, value, kept) => {
    const patientId = await aPatientWhoConsented();
    const model = reads([...COMPLAINT_READ, { slot: "severity", value, quote: said }]);
    const draft = await startIntake(
      patientId,
      { description: `My head hurts badly, ${said}`, locale: "en" },
      model,
    );
    const score = draft.summary.items.find((entry) => entry.slot === "severity");
    expect(score?.value ?? undefined).toBe(kept);
  });

  it("gives the doctor the number for a score said as a word", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads([
      ...COMPLAINT_READ,
      { slot: "duration", value: "2 days", quote: "two days" },
    ]);
    const first = await startIntake(
      patientId,
      { description: "My head hurts badly for two days.", locale: "ps" },
      model,
    );
    expect(first.question?.slot).toBe("severity");
    const next = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: "اته" },
      model,
    );
    const score = next.summary.items.find((entry) => entry.slot === "severity");
    expect(score).toMatchObject({ value: "8 / 10", quote: "اته", verified: true });
  });

  it("asks once more when the answer was about something else", async () => {
    const patientId = await aPatientWhoConsented();
    const heart: Updates = [
      {
        slot: "associated_symptoms",
        value: "Fast heartbeat",
        quote: "my heart is beating fast",
      },
    ];
    const model = reads(COMPLAINT_READ, heart, heart);

    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    expect(first.question?.slot).toBe("duration");
    expect(first.askedAgain).toBe(false);

    const again = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: RAMBLE },
      model,
    );
    expect(again.question?.slot).toBe("duration");
    expect(again.askedAgain).toBe(true);
    expect(again.progress?.number).toBe(first.progress?.number);
    expect(quoteOf(again, "duration")).toBeUndefined();
    expect(quoteOf(again, "associated_symptoms")).toBe("my heart is beating fast");

    // Never a third time: the patient's words are kept as they are.
    const kept = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: RAMBLE },
      model,
    );
    expect(kept.question?.slot).toBe("severity");
    expect(kept.askedAgain).toBe(false);
    expect(quoteOf(kept, "duration")).toBe(RAMBLE);
  });

  it("asks once more when the patient only repeated the main problem", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(COMPLAINT_READ, COMPLAINT_READ);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    const again = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: RAMBLE },
      model,
    );
    expect(again.question?.slot).toBe("duration");
    expect(again.askedAgain).toBe(true);
    expect(quoteOf(again, "duration")).toBeUndefined();
  });

  it("asks once more when the words answer nothing that is asked", async () => {
    const patientId = await aPatientWhoConsented();
    let turn = 0;
    const model = new ExactAnswerLlmProvider({
      id: "stub",
      extract: async () =>
        turn++ === 0
          ? { intent: "answer", updates: COMPLAINT_READ }
          : { intent: "answer", answered: false, updates: [] },
    });
    const text = "my neighbour told me to come here";
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    const again = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(again.question?.slot).toBe("duration");
    expect(again.askedAgain).toBe(true);
    expect(quoteOf(again, "duration")).toBeUndefined();

    const kept = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(kept.question?.slot).toBe("severity");
    expect(quoteOf(kept, "duration")).toBe(text);
  });

  it("keeps the patient's words when the model says they answer but files them elsewhere", async () => {
    const patientId = await aPatientWhoConsented();
    let turn = 0;
    const model = new ExactAnswerLlmProvider({
      id: "stub",
      extract: async () =>
        turn++ === 0
          ? { intent: "answer", updates: UP_TO_MEDICINES_READ }
          : {
              intent: "answer",
              answered: true,
              updates: [
                {
                  slot: "associated_symptoms",
                  value: "Sweats at night",
                  quote: "raat ko paseena aata hai",
                },
              ],
            },
    });
    const text = "Bilkul nahi, lekin raat ko paseena aata hai";
    const first = await startIntake(
      patientId,
      { description: UP_TO_MEDICINES, locale: "en" },
      model,
    );
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "current_medicines")).toBe(text);
    expect(quoteOf(next, "associated_symptoms")).toBe("raat ko paseena aata hai");
    expect(next.question?.slot).toBe("allergies");
  });

  it("fills other empty lines from an answer, and leaves filled ones alone", async () => {
    const patientId = await aPatientWhoConsented();
    const text = "two weeks, my head is splitting, I take nothing";
    const model = reads(COMPLAINT_READ, [
      { slot: "duration", value: "2 weeks", quote: "two weeks" },
      { slot: "chief_complaint", value: "Splitting head", quote: "my head is splitting" },
      { slot: "current_medicines", value: "None", quote: "I take nothing" },
    ]);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "duration")).toBe("two weeks");
    expect(quoteOf(next, "current_medicines")).toBe("I take nothing");
    expect(quoteOf(next, "chief_complaint")).toBe("My head hurts badly");
    expect(next.question?.slot).toBe("severity");
  });

  it("files one short reply under the question that was asked, and still asks the others", async () => {
    // Each time the model spreads the reply over lines the patient was not asked about.
    const spread = [
      ["Nahi", ["current_medicines", "allergies", "past_conditions"]],
      ["Nahi", ["allergies", "past_conditions"]],
      ["Bilkul nahi.", ["current_medicines", "allergies", "past_conditions"]],
    ] as const;
    const value = {
      current_medicines: "None",
      allergies: "No known allergies",
      past_conditions: "No long-term illness",
    };
    for (const [text, slots] of spread) {
      const patientId = await aPatientWhoConsented();
      const quote = text.replace(".", "");
      const model = reads(
        UP_TO_MEDICINES_READ,
        slots.map((slot) => ({ slot, value: value[slot], quote })),
      );
      const first = await startIntake(
        patientId,
        { description: UP_TO_MEDICINES, locale: "en" },
        model,
      );
      expect(first.question?.slot).toBe("current_medicines");
      const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
      expect(quoteOf(next, "current_medicines"), text).toMatch(/nahi/i);
      expect(quoteOf(next, "allergies"), text).toBeUndefined();
      expect(quoteOf(next, "past_conditions"), text).toBeUndefined();
      expect(next.question?.slot, text).toBe("allergies");
    }
  });

  // The five questions of a field leave medicines and allergies unasked, so nothing
  // but these words would ever show a doctor that a "none" was never said.
  it.each([
    ["nothing", undefined],
    ["Nahi", undefined],
    ["No, nothing like that", undefined],
    // The model says that it was answered, and files the words only elsewhere.
    ["No, nothing like that", true],
  ])(
    "never reads %j to a dentist's question as no medicines or allergies (answered: %s)",
    async (text, answered) => {
      const patientId = await aPatientWhoConsented();
      const denied: Updates = [
        { slot: "current_medicines", value: "Takes no medicines", quote: text },
        { slot: "allergies", value: "None", quote: text },
        { slot: "prior_consultation", value: "Has not seen a doctor", quote: text },
      ];
      let turn = 0;
      const model = new ExactAnswerLlmProvider({
        id: "stub",
        extract: async (request) =>
          turn++ === 0
            ? { intent: "answer", updates: COMPLAINT_READ }
            : {
                intent: "answer",
                answered,
                updates: answered
                  ? denied
                  : [
                      { slot: request.question.slot, value: "No", quote: text },
                      ...denied,
                    ],
              },
      });
      const first = await startIntake(
        patientId,
        { description: COMPLAINT, locale: "en", specialty: "Dentist" },
        model,
      );
      const asked = first.question!.slot;
      const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
      expect(quoteOf(next, asked)).toBe(text);
      for (const slot of ["current_medicines", "allergies", "prior_consultation"]) {
        expect(quoteOf(next, slot), slot).toBeUndefined();
      }
      expect(next.question?.slot).not.toBe(asked);
    },
  );

  /** One answer to a dentist's first question, read by the model as told. */
  async function toTheDentist(text: string, quote: string, side: Updates) {
    const patientId = await aPatientWhoConsented();
    let turn = 0;
    const model = new ExactAnswerLlmProvider({
      id: "stub",
      extract: async (request) => ({
        intent: "answer",
        updates:
          turn++ === 0
            ? COMPLAINT_READ
            : [{ slot: request.question.slot, value: "No", quote }, ...side],
      }),
    });
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en", specialty: "Dentist" },
      model,
    );
    return answerFollowUp(patientId, first.submissionId, { text }, model);
  }

  // The model quotes only a part of the answer, for the question or for the rest.
  it.each([
    ["No, nothing like that", "No, nothing like that", "nothing like that"],
    ["No, nothing like that", "No", "nothing like that"],
    ["Nahi, aisa kuch nahi", "Nahi, aisa kuch nahi", "aisa kuch nahi"],
    ["Nahi, aisa kuch nahi", "Nahi", "aisa kuch nahi"],
    ["نہیں، ایسا کچھ نہیں", "نہیں", "ایسا کچھ نہیں"],
    ["No, not as far as I can tell", "No", "not as far as I can tell"],
    ["Nahi doctor sahab", "Nahi", "Nahi doctor sahab"],
  ])("files no other line from %j, read as %j and %j", async (text, quote, rest) => {
    const next = await toTheDentist(text, quote, [
      { slot: "current_medicines", value: "Takes no medicines", quote: rest },
      { slot: "allergies", value: "None", quote: rest },
      { slot: "past_conditions", value: "No long-term illness", quote: rest },
      { slot: "prior_consultation", value: "Has not seen a doctor", quote: rest },
    ]);
    for (const slot of [
      "current_medicines",
      "allergies",
      "past_conditions",
      "prior_consultation",
    ]) {
      expect(quoteOf(next, slot), slot).toBeUndefined();
    }
  });

  it("still asks its own question about what a vague no was spread over", async () => {
    const next = await toTheDentist("No, nothing like that", "No", [
      { slot: "dent_hot_cold_biting", value: "No", quote: "nothing like that" },
    ]);
    expect(next.question?.slot).toBe("dent_hot_cold_biting");
  });

  // Also when the patient does say it. The doctor can then rely on one thing: "none"
  // stands here only when the patient was asked. Their words stay under the summary.
  it.each([
    ["allergies", "None", "I have no allergies"],
    ["allergies", "No known allergies", "کسی چیز سے الرجی نہیں ہے"],
    ["allergies", "None", "الرجي نه لرم"],
    ["current_medicines", "None", "koi dawai nahi leta"],
    ["current_medicines", "Takes nothing", "I take nothing for it"],
    ["past_conditions", "None", "koi aur masla nahi"],
    ["prior_consultation", "Has not seen a doctor", "I have not seen a doctor"],
  ] as const)(
    "never files %s %j without its question: %s",
    async (slot, value, quote) => {
      const next = await toTheDentist(`No. ${quote}`, "No", [{ slot, value, quote }]);
      expect(quoteOf(next, slot)).toBeUndefined();
      expect(next.summary.originalWords.join(" ")).toContain(quote);
      const first = await startIntake(
        await aPatientWhoConsented(),
        { description: `${COMPLAINT} ${quote}`, locale: "en", specialty: "Dentist" },
        reads([...COMPLAINT_READ, { slot, value, quote }]),
      );
      expect(quoteOf(first, slot)).toBeUndefined();
    },
  );

  // This list does ask about them. One "nothing else" must not answer all three.
  it.each([
    ["I have a headache, nothing else", "nothing else"],
    ["I have a headache, nothing else", "I have a headache, nothing else"],
    ["Sar dard hai, aur kuch nahi", "aur kuch nahi"],
  ])("still asks a list's own questions after %j, read as %j", async (text, quote) => {
    const lines = ["current_medicines", "allergies", "prior_consultation"] as const;
    const first = await startIntake(
      await aPatientWhoConsented(),
      { description: text, locale: "en" },
      reads([
        { slot: "chief_complaint", value: "Headache", quote: text.split(",")[0]! },
        ...lines.map((slot) => ({ slot, value: "None", quote })),
      ]),
    );
    for (const slot of lines) expect(quoteOf(first, slot), slot).toBeUndefined();
  });

  it("asks once more when the reply was only a none about something else", async () => {
    const patientId = await aPatientWhoConsented();
    const text = "I have no allergies";
    const read: Updates = [{ slot: "allergies", value: "None", quote: text }];
    // This model does not say whether the question was answered.
    const model = reads(COMPLAINT_READ, read, read);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en", specialty: "Dentist" },
      model,
    );
    const asked = first.question!.slot;
    const again = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(again.question?.slot).toBe(asked);
    expect(quoteOf(again, "allergies")).toBeUndefined();
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, asked)).toBe(text);
    expect(quoteOf(next, "allergies")).toBeUndefined();
  });

  it.each([
    [
      "allergies",
      "No allergies except penicillin",
      "No, only penicillin gives me a rash",
    ],
    ["allergies", "Allergic to peanuts, nothing else", "peanuts, nothing else"],
    ["current_medicines", "Yes, metformin", "Yes, because of the metformin"],
  ] as const)(
    "never loses what is named beside a yes or no: %s %j",
    async (slot, value, text) => {
      const next = await toTheDentist(text, text, [{ slot, value, quote: text }]);
      expect(quoteOf(next, slot)).toBe(text);
    },
  );

  // A "no" to the dentist's own question, in words that also occur in other questions.
  it.each([
    ["past_conditions", "None", "No, nobody in my family has heart disease"],
    ["past_conditions", "None", "Nahi, ghar mein kisi ko ye bimari nahi"],
    ["past_conditions", "None", "نہیں، گھر میں کسی کو یہ بیماری نہیں"],
    ["past_conditions", "No long-term illness", "No, nobody near me has this illness"],
    ["prior_consultation", "Has not seen a doctor", "No, I have not seen any blood"],
    ["prior_consultation", "No", "Nahi, khoon dikhai nahi diya"],
    ["prior_consultation", "No", "نہیں، سب ٹھیک دکھائی دیتا ہے"],
    ["prior_consultation", "Hasn't seen a doctor", "No, the swelling has gone"],
    ["current_medicines", "Takes no medicines", "Nahi, saans theek leta hoon"],
    ["current_medicines", "None", "No, I can take a deep breath"],
    ["current_medicines", "None", "نه، ښه ډوډۍ خورم"],
    ["current_medicines", "Not taking any medicine", "No, I did not take anything new"],
    // No more than "no", said with other words.
    ["allergies", "None that I know of", "No, not that I know of"],
    ["allergies", "No known allergies", "None that I know of"],
    ["current_medicines", "Not right now", "No, not right now"],
    ["current_medicines", "None at the moment", "No, not at the moment"],
    ["allergies", "Doesn't have any", "No, I don't have any"],
    ["prior_consultation", "Hasn't seen a doctor", "No, I haven't"],
    ["prior_consultation", "Has not seen a doctor yet", "aisa kuch nhi"],
  ] as const)("files no %s %j from: %s", async (slot, value, text) => {
    const next = await toTheDentist(text, text, [{ slot, value, quote: text }]);
    expect(quoteOf(next, slot)).toBeUndefined();
  });

  // The value is in English and the words are not, so they share no word.
  it.each([
    [
      "allergies",
      "No allergies except penicillin",
      "نہیں، صرف پینسلین سے دانے نکلتے ہیں",
    ],
    ["allergies", "No, only penicillin", "نه، یوازې د پینسلین سره"],
    ["allergies", "None except peanuts", "Nahi, sirf moongphali se kharish hoti hai"],
    ["current_medicines", "Yes, metformin", "جی ہاں، میں میٹفارمن کھاتا ہوں"],
    ["past_conditions", "Yes, diabetes", "Haan, mujhe sugar hai"],
    [
      "past_conditions",
      "Diabetes, not controlled",
      "Mujhe sugar hai lekin control mein nahi",
    ],
    [
      "prior_consultation",
      "Went to hospital, nothing found",
      "ہسپتال گیا تھا، کچھ نہیں نکلا",
    ],
    [
      "current_medicines",
      "Took Panadol, no relief",
      "پیناڈول کھائی تھی مگر فرق نہیں پڑا",
    ],
  ] as const)("keeps %s %j from: %s", async (slot, value, text) => {
    const next = await toTheDentist(text, text, [{ slot, value, quote: text }]);
    expect(quoteOf(next, slot)).toBe(text);
    // The same words in the first description.
    const model = reads([...COMPLAINT_READ, { slot, value, quote: text }]);
    const first = await startIntake(
      await aPatientWhoConsented(),
      { description: `${COMPLAINT} ${text}`, locale: "en", specialty: "Dentist" },
      model,
    );
    expect(quoteOf(first, slot)).toBe(text);
  });

  it("files a medicine the patient names in the same words as the answer", async () => {
    const patientId = await aPatientWhoConsented();
    const text = "I take metformin for it";
    let turn = 0;
    const model = new ExactAnswerLlmProvider({
      id: "stub",
      extract: async (request) => ({
        intent: "answer",
        updates:
          turn++ === 0
            ? COMPLAINT_READ
            : [
                { slot: request.question.slot, value: "Takes metformin", quote: text },
                { slot: "current_medicines", value: "Metformin", quote: text },
              ],
      }),
    });
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en", specialty: "Dentist" },
      model,
    );
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "current_medicines")).toBe(text);
  });

  it("keeps a second fact in the same words when it would never be asked about", async () => {
    const patientId = await aPatientWhoConsented();
    const text = "I take metformin for diabetes";
    const model = reads(UP_TO_MEDICINES_READ, [
      { slot: "current_medicines", value: "Metformin", quote: text },
      { slot: "past_conditions", value: "Diabetes", quote: text },
    ]);
    const first = await startIntake(
      patientId,
      { description: UP_TO_MEDICINES, locale: "en" },
      model,
    );
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "current_medicines")).toBe(text);
    expect(quoteOf(next, "past_conditions")).toBe(text);
    expect(next.question?.slot).toBe("allergies");
  });

  it("keeps a direct answer the first time, however it is worded", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(COMPLAINT_READ, []);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    const text = "since my cousin's wedding in the village";
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "duration")).toBe(text);
    expect(next.question?.slot).toBe("severity");
  });

  it("does not ask again for a number when the patient said it in words", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(
      [...COMPLAINT_READ, { slot: "duration", value: "2 days", quote: "two days" }],
      [
        { slot: "severity", value: 9, quote: "very bad at night" },
        { slot: "associated_symptoms", value: "Sweating", quote: "I sweat" },
      ],
    );
    const first = await startIntake(
      patientId,
      { description: "My head hurts badly for two days.", locale: "en" },
      model,
    );
    expect(first.question?.slot).toBe("severity");
    const text = "very bad at night and I sweat";
    const next = await answerFollowUp(patientId, first.submissionId, { text }, model);
    expect(quoteOf(next, "severity")).toBe(text);
    expect(next.question?.slot).toBe("current_medicines");
  });

  it("takes a line the patient skipped, when they mention it later", async () => {
    const patientId = await aPatientWhoConsented();
    const model = reads(COMPLAINT_READ, [
      { slot: "severity", value: 7, quote: "7" },
      { slot: "duration", value: "2 days", quote: "two days" },
    ]);
    const first = await startIntake(
      patientId,
      { description: COMPLAINT, locale: "en" },
      model,
    );
    await answerFollowUp(patientId, first.submissionId, { skip: true }, model);
    const next = await answerFollowUp(
      patientId,
      first.submissionId,
      { text: "about 7, for two days now" },
      model,
    );
    expect(quoteOf(next, "duration")).toBe("two days");
  });
});
