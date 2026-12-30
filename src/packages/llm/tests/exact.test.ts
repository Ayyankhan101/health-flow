import { describe, expect, it } from "vitest";
import {
  ExactAnswerLlmProvider,
  namesSomething,
  type ExtractionRequest,
  type LlmProvider,
} from "../index";

/** An inner provider that records calls and returns a marker result. */
function spyProvider() {
  const calls: ExtractionRequest[] = [];
  const provider: LlmProvider = {
    id: "spy",
    async extract(request) {
      calls.push(request);
      return { intent: "answer", updates: [] };
    },
  };
  return { provider, calls };
}

const choiceRequest = (utterance: string): ExtractionRequest => ({
  utterance,
  locale: "en",
  templateId: "general",
  question: {
    id: "general.has_pain",
    slot: "has_pain",
    kind: "choice",
    text: "Is there any pain?",
    choices: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
  allowedSlots: [],
  alreadyProvided: [],
});

const scaleRequest = (utterance: string): ExtractionRequest => ({
  utterance,
  locale: "en",
  templateId: "general",
  question: {
    id: "general.severity",
    slot: "severity",
    kind: "scale",
    text: "How severe?",
  },
  allowedSlots: [],
  alreadyProvided: [],
});

describe("ExactAnswerLlmProvider", () => {
  it("answers a tapped choice label directly, without calling the model", async () => {
    const { provider, calls } = spyProvider();
    const result = await new ExactAnswerLlmProvider(provider).extract(
      choiceRequest("Yes"),
    );
    expect(calls).toHaveLength(0);
    expect(result).toEqual({
      intent: "answer",
      updates: [{ slot: "has_pain", value: "yes", quote: "Yes" }],
    });
  });

  it("matches a choice label ignoring case and surrounding space", async () => {
    const { provider, calls } = spyProvider();
    const result = await new ExactAnswerLlmProvider(provider).extract(
      choiceRequest("  no "),
    );
    expect(calls).toHaveLength(0);
    expect(result.updates[0]).toMatchObject({ value: "no" });
  });

  it("answers a bare number on a scale question directly", async () => {
    const { provider, calls } = spyProvider();
    const result = await new ExactAnswerLlmProvider(provider).extract(scaleRequest("7"));
    expect(calls).toHaveLength(0);
    expect(result.updates).toEqual([{ slot: "severity", value: 7, quote: "7" }]);
  });

  it("accepts 0 and 10 and refuses a number outside the scale", async () => {
    const { provider, calls } = spyProvider();
    const exact = new ExactAnswerLlmProvider(provider);
    expect((await exact.extract(scaleRequest("0"))).updates[0]).toMatchObject({
      value: 0,
    });
    expect((await exact.extract(scaleRequest("10"))).updates[0]).toMatchObject({
      value: 10,
    });
    await exact.extract(scaleRequest("11"));
    expect(calls).toHaveLength(1);
  });

  it.each([
    ["eight", 8],
    ["Eight.", 8],
    ["it's eight", 8],
    ["zero", 0],
    ["آٹھ", 8],
    ["آٹھ ہے۔", 8],
    ["۸", 8],
    ["۱۰", 10],
    ["aath hai", 8],
    ["das", 10],
    ["اته", 8],
    ["اته دی", 8],
    ["درې", 3],
    // Typed on an Arabic keyboard, with its own letters and digits.
    ["دري", 3],
    ["٨", 8],
    ["8.", 8],
  ])("reads the score %s without the model", async (utterance, value) => {
    const { provider, calls } = spyProvider();
    const result = await new ExactAnswerLlmProvider(provider).extract(
      scaleRequest(utterance),
    );
    expect(calls).toHaveLength(0);
    expect(result.updates).toEqual([{ slot: "severity", value, quote: utterance }]);
  });

  it.each([
    "eight days",
    "seven or eight",
    "7-8",
    "8.5",
    "۱۱",
    // "No" in Pashto and Roman Urdu, which is close to "nine".
    "نه",
    "no",
    "not eight",
    "hai",
  ])("leaves %s on a scale question to the model", async (utterance) => {
    const { provider, calls } = spyProvider();
    await new ExactAnswerLlmProvider(provider).extract(scaleRequest(utterance));
    expect(calls).toHaveLength(1);
  });

  it("turns a score that the model gave as a word into its number", async () => {
    const scored = (value: string) =>
      new ExactAnswerLlmProvider({
        id: "word",
        extract: async () => ({
          intent: "answer",
          answered: true,
          updates: [{ slot: "severity", value, quote: "اته" }],
        }),
      }).extract(scaleRequest("زما په خیال اته"));
    expect((await scored("اته")).updates).toEqual([
      { slot: "severity", value: 8, quote: "اته" },
    ]);
    expect((await scored("۸")).updates[0]).toMatchObject({ value: 8 });
    expect((await scored("8")).updates[0]).toMatchObject({ value: 8 });
  });

  it("does not take a number word on another question for a score", async () => {
    const { provider, calls } = spyProvider();
    const request = scaleRequest("eight");
    await new ExactAnswerLlmProvider(provider).extract({
      ...request,
      question: { ...request.question, slot: "duration", kind: "text" },
    });
    expect(calls).toHaveLength(1);
  });

  it("hands free text to the model unchanged", async () => {
    const { provider, calls } = spyProvider();
    const request = choiceRequest("yes, it hurts a lot when I stand");
    await new ExactAnswerLlmProvider(provider).extract(request);
    expect(calls).toEqual([request]);
  });

  it("hands text questions to the model even when the text looks like a choice", async () => {
    const { provider, calls } = spyProvider();
    const request: ExtractionRequest = {
      ...choiceRequest("Yes"),
      question: {
        id: "general.chief_complaint",
        slot: "chief_complaint",
        kind: "text",
        text: "Why?",
      },
    };
    await new ExactAnswerLlmProvider(provider).extract(request);
    expect(calls).toHaveLength(1);
  });

  it("keeps the inner provider's id so logs name the real model", () => {
    expect(new ExactAnswerLlmProvider(spyProvider().provider).id).toBe("spy");
  });
});

describe("ExactAnswerLlmProvider output guard", () => {
  const textRequest = (utterance: string): ExtractionRequest => ({
    utterance,
    locale: "en",
    templateId: "general",
    question: {
      id: "general.allergies",
      slot: "allergies",
      kind: "text",
      text: "Do you have any allergy to a medicine or food?",
    },
    allowedSlots: [],
    alreadyProvided: [{ slot: "associated_symptoms", value: "Some dizziness" }],
  });

  const returning = (
    result: Awaited<ReturnType<LlmProvider["extract"]>>,
  ): LlmProvider => ({
    id: "stub",
    extract: async () => result,
  });

  it("drops a value copied from another slot's earlier answer and keeps the patient's own words", async () => {
    const leaky = returning({
      intent: "answer",
      updates: [
        {
          slot: "allergies",
          value: "Some dizziness",
          quote: "No allergies that I know of",
        },
      ],
    });
    const result = await new ExactAnswerLlmProvider(leaky).extract(
      textRequest("No allergies that I know of"),
    );
    expect(result.updates).toEqual([
      {
        slot: "allergies",
        value: "No allergies that I know of",
        quote: "No allergies that I know of",
      },
    ]);
  });

  it("keeps a line the model read a second time, so its words are not filed under the question", async () => {
    const again = {
      intent: "answer" as const,
      updates: [
        {
          slot: "associated_symptoms" as const,
          value: "Some dizziness",
          quote: "everything is spinning",
        },
      ],
    };
    const result = await new ExactAnswerLlmProvider(returning(again)).extract(
      textRequest("everything is spinning"),
    );
    expect(result).toEqual(again);
  });

  it("keeps a copied-looking value when the patient really said it in this turn", async () => {
    const ok = returning({
      intent: "answer",
      updates: [
        {
          slot: "allergies",
          value: "Some dizziness",
          quote: "Some dizziness after penicillin",
        },
      ],
    });
    const result = await new ExactAnswerLlmProvider(ok).extract(
      textRequest("Some dizziness after penicillin"),
    );
    expect(result.updates[0]).toMatchObject({ value: "Some dizziness" });
  });

  it("keeps a plain Yes or No that an earlier line has too, when the patient said it", async () => {
    const said = [
      ["No", "No."],
      ["No", "نہیں"],
      ["No", "جی نہیں"],
      ["No", "nahi hai"],
      ["None", "koi nahi"],
      ["Not yet", "not yet"],
      ["No", "نشته"],
      ["Yes", "ji"],
      ["Yes", "جی ہاں"],
      ["Yes", "هو"],
    ] as const;
    for (const [value, utterance] of said) {
      const update = { slot: "allergies" as const, value, quote: utterance };
      const result = await new ExactAnswerLlmProvider(
        returning({ intent: "answer", updates: [update] }),
      ).extract({
        ...textRequest(utterance),
        alreadyProvided: [{ slot: "current_medicines", value }],
      });
      expect(result.updates, utterance).toEqual([update]);
    }
  });

  it("keeps the patient's words instead of a repeated Yes or No when they said more or other", async () => {
    const said = [
      ["No", "penicillin se"],
      ["No", "نہانے کے بعد خارش"],
      // An allergy is named, and the "no" is about something else.
      ["No", "haan, penicillin se, aur kisi cheez se nahi"],
      ["No", "ہاں، پنسلین سے، اور کسی چیز سے نہیں"],
      ["No", "nahi, sirf penicillin se"],
      ["No", "penicillin se hoti hai na"],
      ["No", "ji hai na"],
      ["No", "د پنسلین نه حساسیت لرم"],
      ["No", "I know I am allergic to penicillin"],
      // Not knowing is not a no.
      ["No", "pata nahi"],
      ["No", "nahi pata"],
      ["No", "yaad nahi"],
      ["No", "پتہ نہیں"],
      ["No", "یاد نہیں"],
      ["No", "نه پوهیږم"],
      ["No", "I don't know"],
      ["No", "not sure"],
      ["Yes", "ji nahi"],
      ["Yes", "جی نہیں"],
    ] as const;
    for (const [value, utterance] of said) {
      const copied = returning({
        intent: "answer",
        updates: [{ slot: "allergies", value, quote: utterance }],
      });
      const result = await new ExactAnswerLlmProvider(copied).extract({
        ...textRequest(utterance),
        alreadyProvided: [{ slot: "current_medicines", value }],
      });
      expect(result.updates, utterance).toEqual([
        { slot: "allergies", value: utterance, quote: utterance },
      ]);
    }
  });

  it("takes a bare yes or no only for the question that was asked", async () => {
    const elsewhere = (value: string, quote: string) =>
      returning({
        intent: "answer",
        updates: [{ slot: "current_medicines", value, quote }],
      });
    const bare = [
      ...["Nahi", "جی نہیں۔", "هو", "ji", "kuch nahi", "bilkul nahi", "kuch bhi nahi"],
      ...[
        "abhi nahi",
        "کچھ نہیں",
        "بالکل نہیں",
        "کچھ بھی نہیں",
        "هیڅ نه",
        "nothing at all",
      ],
    ];
    for (const utterance of bare) {
      const result = await new ExactAnswerLlmProvider(elsewhere("No", utterance)).extract(
        textRequest(utterance),
      );
      expect(result.updates, utterance).toEqual([
        { slot: "allergies", value: utterance, quote: utterance },
      ]);
    }
    // Small words alone are no yes: "kuch" is "some".
    for (const utterance of ["kuch", "abhi", "all"]) {
      const update = {
        slot: "current_medicines" as const,
        value: "Some",
        quote: utterance,
      };
      const result = await new ExactAnswerLlmProvider(
        returning({ intent: "answer", updates: [update] }),
      ).extract(textRequest(utterance));
      expect(result.updates, utterance).toEqual([update]);
    }
    // A no that names what it is about still counts for that line.
    const named = await new ExactAnswerLlmProvider(
      elsewhere("None", "no medicines"),
    ).extract(textRequest("no medicines"));
    expect(named.updates).toEqual([
      { slot: "current_medicines", value: "None", quote: "no medicines" },
    ]);
  });

  it("hears a polite no in a reply, but not in a first description", async () => {
    const update = {
      slot: "prior_consultation" as const,
      value: "No",
      quote: "no doctor",
    };
    const model = returning({ intent: "answer", updates: [update] });
    const heard = (request: ExtractionRequest) =>
      new ExactAnswerLlmProvider(model).extract(request);
    const reply = await heard(textRequest("no doctor"));
    expect(reply.updates.map(({ slot }) => slot)).toEqual(["allergies"]);
    const described = await heard({
      ...textRequest("a cough, no doctor"),
      task: "extract_all",
    });
    expect(described.updates).toEqual([update]);
  });

  it("does not lose a No that came with something for another line", async () => {
    // What the patient said, and the parts the model quotes for the two lines.
    const replies = [
      ["نه، خو د شپې خولې کوم", "نه", "د شپې خولې کوم"],
      [
        "I have no allergies, but I sweat at night",
        "I have no allergies",
        "I sweat at night",
      ],
      [
        "mujhe koi allergy nahi, lekin raat ko paseena aata hai",
        "mujhe koi allergy nahi",
        "raat ko paseena aata hai",
      ],
      [
        "Bilkul nahi, raat ko paseena aata hai",
        "Bilkul nahi",
        "raat ko paseena aata hai",
      ],
    ] as const;
    for (const [utterance, no, other] of replies) {
      const sweating = {
        slot: "associated_symptoms" as const,
        value: "Sweating at night",
        quote: other,
      };
      const read = returning({
        intent: "answer",
        updates: [{ slot: "allergies", value: "No", quote: no }, sweating],
      });
      // Allergies and medicines are asked as a list, how long as a duration.
      for (const kind of ["text", "list", "duration"] as const) {
        const asked = textRequest(utterance);
        const result = await new ExactAnswerLlmProvider(read).extract({
          ...asked,
          question: { ...asked.question, kind },
          alreadyProvided: [{ slot: "current_medicines", value: "No" }],
        });
        expect(result.updates, `${kind}: ${utterance}`).toEqual([
          { slot: "allergies", value: utterance, quote: utterance },
          sweating,
        ]);
      }
    }
  });

  it("does not read a number beside a small word as a bare yes", async () => {
    const score = { slot: "severity" as const, value: 7, quote: "7 hai" };
    const allergy = { slot: "allergies" as const, value: "Dust", quote: "dhool se" };
    const both = await new ExactAnswerLlmProvider(
      returning({ intent: "answer", updates: [allergy, score] }),
    ).extract(textRequest("dhool se, 7 hai"));
    expect(both.updates).toEqual([allergy, score]);

    const fever = await new ExactAnswerLlmProvider(
      returning({
        intent: "answer",
        updates: [{ slot: "allergies", value: "Yes", quote: "haan ۱۰۲" }],
      }),
    ).extract({
      ...textRequest("haan ۱۰۲"),
      alreadyProvided: [{ slot: "current_medicines", value: "Yes" }],
    });
    expect(fever.updates[0]?.value).toBe("haan ۱۰۲");
  });

  it("passes a normal model answer through unchanged", async () => {
    const good = returning({
      intent: "answer",
      updates: [
        { slot: "allergies", value: "penicillin", quote: "I am allergic to penicillin" },
      ],
    });
    const result = await new ExactAnswerLlmProvider(good).extract(
      textRequest("I am allergic to penicillin"),
    );
    expect(result.updates).toEqual([
      { slot: "allergies", value: "penicillin", quote: "I am allergic to penicillin" },
    ]);
  });

  it("records the verbatim words when the model returns nothing for a text question", async () => {
    const empty = returning({ intent: "answer", updates: [] });
    const result = await new ExactAnswerLlmProvider(empty).extract(
      textRequest("No, thank you"),
    );
    expect(result.updates).toEqual([
      { slot: "allergies", value: "No, thank you", quote: "No, thank you" },
    ]);
  });

  it("does not file words under the question when the model says they do not answer it", async () => {
    const offTopic = returning({ intent: "answer", answered: false, updates: [] });
    const exact = new ExactAnswerLlmProvider(offTopic);
    expect(await exact.extract(textRequest("my head hurts and I cannot sleep"))).toEqual({
      intent: "answer",
      answered: false,
      updates: [],
    });
    // A bare yes or no always answers what was asked, whatever the model says.
    for (const utterance of ["Nahi", "جی نہیں", "هو"]) {
      expect((await exact.extract(textRequest(utterance))).updates, utterance).toEqual([
        { slot: "allergies", value: utterance, quote: utterance },
      ]);
    }
  });

  it("takes not knowing as the answer, so it is not asked again", async () => {
    const offTopic = returning({ intent: "answer", answered: false, updates: [] });
    const exact = new ExactAnswerLlmProvider(offTopic);
    const unknown = [
      ...["I don't know", "I don’t remember", "not sure", "pata nahi", "nahi pata"],
      ...["yaad nahi", "mujhe maloom nahi", "پتہ نہیں", "مجھے نہیں پتہ", "یاد نہیں"],
      "نه پوهیږم",
    ];
    for (const utterance of unknown) {
      const asked = textRequest(utterance);
      expect(await exact.extract(asked), utterance).toEqual({
        intent: "answer",
        answered: true,
        updates: [{ slot: "allergies", value: utterance, quote: utterance }],
      });
      // A score has no words to file here, but the question was still answered.
      const scale = { ...asked, question: { ...asked.question, kind: "scale" as const } };
      expect((await exact.extract(scale)).answered, utterance).toBe(true);
    }
    // Not knowing about something else is no answer.
    const other = await exact.extract(textRequest("my head hurts, I don't know why"));
    expect(other).toMatchObject({ answered: false, updates: [] });
  });

  it("does not invent an answer for a choice question the model could not read", async () => {
    const empty = returning({ intent: "answer", updates: [] });
    const result = await new ExactAnswerLlmProvider(empty).extract(
      choiceRequest("it depends on the day"),
    );
    expect(result.updates).toEqual([]);
  });

  it("treats a blank value as no answer and records the patient's words instead", async () => {
    const blank = returning({
      intent: "answer",
      updates: [
        { slot: "allergies", value: "", quote: "No long-term illness and no surgery" },
      ],
    });
    const result = await new ExactAnswerLlmProvider(blank).extract(
      textRequest("No long-term illness and no surgery"),
    );
    expect(result.updates).toEqual([
      {
        slot: "allergies",
        value: "No long-term illness and no surgery",
        quote: "No long-term illness and no surgery",
      },
    ]);
  });

  it("treats an empty list as no answer too", async () => {
    const emptyList = returning({
      intent: "answer",
      updates: [{ slot: "allergies", value: [], quote: "none" }],
    });
    const result = await new ExactAnswerLlmProvider(emptyList).extract(
      textRequest("none"),
    );
    expect(result.updates).toEqual([{ slot: "allergies", value: "none", quote: "none" }]);
  });

  it("does not let the model skip a question the patient actually answered", async () => {
    const overEager = returning({ intent: "skip", updates: [] });
    const result = await new ExactAnswerLlmProvider(overEager).extract(
      textRequest("No long-term illness and no surgery"),
    );
    expect(result).toEqual({
      intent: "answer",
      updates: [
        {
          slot: "allergies",
          value: "No long-term illness and no surgery",
          quote: "No long-term illness and no surgery",
        },
      ],
    });
  });

  it("keeps a skip when the patient used a skip phrase", async () => {
    const skip = returning({ intent: "skip", updates: [] });
    const exact = new ExactAnswerLlmProvider(skip);
    expect(await exact.extract(textRequest("I don't know"))).toEqual({
      intent: "skip",
      updates: [],
    });
    expect(await exact.extract(textRequest("not sure"))).toEqual({
      intent: "skip",
      updates: [],
    });
  });

  it("leaves skip and stop intents alone", async () => {
    const skip = returning({ intent: "skip", updates: [] });
    const result = await new ExactAnswerLlmProvider(skip).extract(textRequest("skip"));
    expect(result).toEqual({ intent: "skip", updates: [] });
  });
});

describe("whether a value names something, or is only a yes or a no", () => {
  it.each([
    ...["None", "Nil", "N/A", "NKDA", "Yes", "Not right now", "None at the moment"],
    ...["No known allergies", "None that I know of", "Not that I know of"],
    ...["Takes no medicines", "Takes no regular medicines", "Takes nothing for it"],
    ...[
      "Doesn't take any medicine",
      "Doesn’t have any",
      "Is not on any regular medication",
    ],
    ...[
      "Has not seen a doctor",
      "Has never visited a doctor",
      "Hasn't seen a doctor yet",
    ],
    ...[
      "Child has no allergies",
      "Patient denies any allergies",
      "Healthy, no illnesses",
    ],
    ...["Nobody in the family has heart disease", "No family history of heart disease"],
    // A denial counts for the whole list behind it, and for a name before it.
    ...["No heart disease, diabetes or BP", "Diabetes: no", "Penicillin, none"],
    ...["No other illnesses", "Nothing else", "koi dawa nahi", "koi dawai nhi"],
    ...["NA", "NKA", "Nope", "Unknown", "Otherwise healthy", "Good health", "Yes, on it"],
    ...["Overall healthy, no other illnesses", "Generally healthy, no illnesses"],
    ...[
      "No illnesses, no medicines, not seen a doctor",
      "Has no allergies",
      "Medicines: NA",
      "Allergies unknown",
    ],
  ])("names nothing: %j", (value) => {
    expect(namesSomething(value)).toBe(false);
  });

  it.each([
    ...["Metformin", "Yes, metformin", "Saw a doctor last week"],
    ...["None except peanuts", "No allergies except penicillin", "Nothing, only Panadol"],
    ...["No medicines other than Panadol", "Allergic to peanuts, nothing else"],
    ...["Took Panadol, no relief", "Panadol gave no relief", "Panadol did not help"],
    ...["Took Panadol, no other medicines", "Penicillin allergy, no others"],
    ...["Diabetes, not controlled", "Metformin, not regularly"],
    ...["No regular medicines, takes Panadol sometimes", "No allergies, has asthma"],
    ...["Went to hospital, no improvement", "Went to hospital, nothing found"],
    // No name, but more than a yes: the patient did see one, or does take one.
    ...["Saw a doctor", "Yes, saw a doctor", "Takes medicine", "Has an allergy"],
    ...["Saw a doctor, no medicines given", "On medication, not regularly"],
    // A name, and then a "no" about something else.
    ...["Diabetes, not taking any medicine", "High blood pressure, no medicines"],
    ...["Asthma as a child, not now", "Saw a doctor last week, no medicines given"],
    ...["No food allergies, allergic to dust", "Diabetes (no medicines)"],
    // Not knowing what it is called does not take back that there is one.
    ...["Takes BP tablets, name unknown", "Takes some tablets, name unknown"],
    ...["Takes BP tablets, name not known", "Allergic to an unknown medicine"],
    ...["Allergic to a medicine", "Panadol leta hoon na"],
  ])("names something: %j", (value) => {
    expect(namesSomething(value)).toBe(true);
  });

  it("reads a list as one", () => {
    expect(namesSomething(["None"])).toBe(false);
    expect(namesSomething(["Metformin", "nothing else"])).toBe(true);
  });
});
