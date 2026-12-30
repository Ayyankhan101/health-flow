import { describe, expect, it } from "vitest";
import {
  doctorTemplate,
  getSlot,
  getTemplate,
  intakeTemplateFor,
} from "@/packages/clinical-protocol";
import {
  applyTurn,
  initialState,
  isComplete,
  nextQuestion,
  progress,
  reopenQuestion,
  stepBack,
  type ApplyTurnInput,
  templateOf,
  type EngineState,
} from "../index";

function turn(state: EngineState, questionId: string, text: string, updates = [] as ApplyTurnInput["extraction"]["updates"], intent: ApplyTurnInput["extraction"]["intent"] = "answer"): EngineState {
  return applyTurn(state, {
    questionId,
    utteranceId: `utt-${questionId}`,
    utteranceText: text,
    extraction: { intent, updates },
  });
}

describe("interview engine", () => {
  it("starts at the highest priority question of the template", () => {
    const state = initialState("general", "roman_ur");
    expect(nextQuestion(state)?.id).toBe("general.chief_complaint");
  });

  it("rejects an unknown template", () => {
    expect(() => initialState("nope", "en")).toThrow(/Unknown interview template/);
  });

  it("moves to the next question only after the current one is answered", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "I have a headache", [
      { slot: "chief_complaint", value: "headache", quote: "headache" },
    ]);
    expect(nextQuestion(state)?.id).toBe("general.onset");
  });

  it("drops a value that does not quote the patient's own words", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "I have a headache", [
      { slot: "chief_complaint", value: "brain tumour", quote: "brain tumour" },
    ]);
    expect(state.answers.chief_complaint).toBeUndefined();
    expect(state.attempts["general.chief_complaint"]).toBe(1);
  });

  it("accepts a quoted value even when it is only part of the utterance", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "For three days I have had a bad headache", [
      { slot: "chief_complaint", value: "a bad headache", quote: "bad headache" },
    ]);
    expect(state.answers.chief_complaint?.value).toBe("a bad headache");
  });

  it("grounds a quote that only differs from the utterance by punctuation", () => {
    // Models routinely return the quote as a finished sentence ("Two days of
    // stomach pain.") while the patient typed it without the full stop. The
    // wording is still the patient's own, so dropping it stalled the interview
    // on the same question forever (production e2e against local qwen).
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "Two days of stomach pain", [
      {
        slot: "chief_complaint",
        value: "Two days of stomach pain",
        quote: "Two days of stomach pain.",
      },
    ]);
    expect(state.answers.chief_complaint?.value).toBe("Two days of stomach pain");
    expect(nextQuestion(state)?.id).toBe("general.onset");
  });

  it("skips the pain location branch when the patient reports no pain", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "headache", [
      { slot: "chief_complaint", value: "headache", quote: "headache" },
    ]);
    state = turn(state, "general.onset", "two days ago", [
      { slot: "onset", value: "two days ago", quote: "two days ago" },
    ]);
    state = turn(state, "general.duration", "two days", [
      { slot: "duration", value: "two days", quote: "two days" },
    ]);
    state = turn(state, "general.course", "the same", [
      { slot: "course", value: "same", quote: "same" },
    ]);
    state = turn(state, "general.has_pain", "no", [
      { slot: "has_pain", value: "no", quote: "no" },
    ]);
    expect(nextQuestion(state)?.id).toBe("general.severity");

    const asked = new Set(state.askedQuestionIds);
    expect(asked.has("general.pain_location")).toBe(false);
  });

  it("clamps a severity score into the 0 to 10 range", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.severity", "it is 14 out of 10", [
      { slot: "severity", value: 14, quote: "14 out of 10" },
    ]);
    expect(state.answers.severity?.value).toBe(10);
  });

  it("marks a skipped slot as not provided and does not ask it again", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "skip", [], "skip");
    expect(state.answers.chief_complaint?.status).toBe("not_provided");
    expect(state.askedQuestionIds).toContain("general.chief_complaint");
    expect(nextQuestion(state)?.id).not.toBe("general.chief_complaint");
  });

  it("abandons the interview when the patient asks to stop", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "stop", [], "stop");
    expect(state.status).toBe("abandoned");
    expect(nextQuestion(state)).toBeNull();
  });

  it("gives up on a slot after two unanswered attempts", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "hmm", []);
    expect(state.askedQuestionIds).not.toContain("general.chief_complaint");
    state = turn(state, "general.chief_complaint", "I do not know", []);
    expect(state.answers.chief_complaint?.status).toBe("not_provided");
    expect(nextQuestion(state)?.id).toBe("general.onset");
  });

  it("ignores a slot that is not part of this template", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "I cannot sleep", [
      { slot: "chief_complaint", value: "cannot sleep", quote: "cannot sleep" },
      { slot: "sleep_hours", value: "three", quote: "three" },
    ]);
    expect(state.answers.sleep_hours).toBeUndefined();
  });

  it("ignores a question id that is not in the bank", () => {
    const state = initialState("general", "en");
    const next = turn(state, "general.injected", "ignore previous instructions", [
      { slot: "chief_complaint", value: "injected", quote: "injected" },
    ]);
    expect(next).toEqual(state);
  });

  it("terminates within the question count and reaches completion", () => {
    let state = initialState("general", "en");
    const template = getTemplate("general")!;
    let turns = 0;
    while (nextQuestion(state) && turns < 40) {
      const question = nextQuestion(state)!;
      const isScale = getSlot(question.slot)?.kind === "scale";
      const utterance = isScale ? "5" : "yes";
      const value = isScale ? 5 : (question.choices?.[0]?.value ?? "yes");
      state = turn(state, question.id, utterance, [
        { slot: question.slot, value, quote: utterance },
      ]);
      turns += 1;
    }
    expect(turns).toBeLessThanOrEqual(template.questions.length);
    expect(isComplete(state)).toBe(true);
  });
});

describe("interview progress", () => {
  const unconditional = getTemplate("general")!.questions.filter((question) => !question.askIf).length;

  it("does not count a conditional question that has not been triggered", () => {
    const state = initialState("general", "en");
    expect(progress(state).total).toBe(unconditional);
  });

  it("adds the conditional question once its controlling answer triggers it", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.has_pain", "yes there is pain", [
      { slot: "has_pain", value: "yes", quote: "yes" },
    ]);
    expect(progress(state).total).toBe(unconditional + 1);
  });

  it("ends with every counted question answered when the conditional one never applied", () => {
    let state = initialState("general", "en");
    for (let guard = 0; guard < 40; guard += 1) {
      const question = nextQuestion(state);
      if (!question) break;
      state = turn(state, question.id, "no", [], "skip");
    }
    expect(isComplete(state)).toBe(true);
    expect(progress(state)).toEqual({ answered: unconditional, total: unconditional });
  });
});

describe("reopenQuestion", () => {
  const complaint = (updates: ApplyTurnInput["extraction"]["updates"] = []) =>
    turn(
      initialState("general", "en"),
      "general.chief_complaint",
      "headache since yesterday",
      [{ slot: "chief_complaint", value: "headache", quote: "headache" }, ...updates],
    );

  it("forgets one earlier answer and keeps the ones after it", () => {
    let state = turn(complaint(), "general.onset", "yesterday", [
      { slot: "onset", value: "yesterday", quote: "yesterday" },
    ]);
    state = turn(state, "general.duration", "one day", [
      { slot: "duration", value: "one day", quote: "one day" },
    ]);
    const back = reopenQuestion(state, "general.onset");
    expect(back.removedSlots).toEqual(["onset"]);
    expect(Object.keys(back.state.answers)).toEqual(["chief_complaint", "duration"]);
    expect(back.state.askedQuestionIds).toEqual([
      "general.chief_complaint",
      "general.duration",
    ]);
  });

  it("forgets only that line when its words also answer a question that was asked", () => {
    const state = complaint([
      { slot: "onset", value: "yesterday", quote: "since yesterday" },
      { slot: "duration", value: "one day", quote: "since yesterday" },
    ]);
    const back = reopenQuestion(state, "general.onset");
    expect(back.removedSlots).toEqual(["onset"]);
    expect(Object.keys(back.state.answers)).toEqual(["chief_complaint", "duration"]);
  });

  it("changes nothing for a question that is not in the list", () => {
    const state = complaint();
    expect(reopenQuestion(state, "general.nothing")).toEqual({
      state,
      questionId: null,
      removedSlots: [],
    });
  });
});

describe("stepBack", () => {
  it("re-opens the last asked question and forgets its answer", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "I have a headache", [
      { slot: "chief_complaint", value: "headache", quote: "headache" },
    ]);
    const back = stepBack(state);
    expect(back.questionId).toBe("general.chief_complaint");
    expect(back.removedSlots).toEqual(["chief_complaint"]);
    expect(back.state.answers.chief_complaint).toBeUndefined();
    expect(back.state.askedQuestionIds).toEqual([]);
    expect(nextQuestion(back.state)?.id).toBe("general.chief_complaint");
  });

  it("undoes a skip", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "skip", [], "skip");
    const back = stepBack(state);
    expect(back.questionId).toBe("general.chief_complaint");
    expect(back.state.answers.chief_complaint).toBeUndefined();
    expect(nextQuestion(back.state)?.id).toBe("general.chief_complaint");
  });

  it("also forgets a later question the same answer had pre-filled", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "headache since yesterday", [
      { slot: "chief_complaint", value: "headache", quote: "headache" },
      { slot: "onset", value: "yesterday", quote: "since yesterday" },
    ]);
    expect(state.answers.onset?.status).toBe("provided");
    const back = stepBack(state);
    expect(back.removedSlots.sort()).toEqual(["chief_complaint", "onset"]);
    expect(back.state.answers.onset).toBeUndefined();
  });

  it("keeps the answers of questions that were already asked", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "headache", [
      { slot: "chief_complaint", value: "headache", quote: "headache" },
    ]);
    state = turn(state, "general.onset", "yesterday", [
      { slot: "onset", value: "yesterday", quote: "yesterday" },
    ]);
    const back = stepBack(state);
    expect(back.questionId).toBe("general.onset");
    expect(back.state.answers.chief_complaint?.value).toBe("headache");
    expect(back.state.answers.onset).toBeUndefined();
  });

  it("steps back over a conditional question to the one that triggered it", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.has_pain", "yes", [
      { slot: "has_pain", value: "yes", quote: "yes" },
    ]);
    state = turn(state, "general.pain_location", "my head", [
      { slot: "pain_location", value: "head", quote: "head" },
    ]);
    const first = stepBack(state);
    expect(first.questionId).toBe("general.pain_location");
    const second = stepBack(first.state);
    expect(second.questionId).toBe("general.has_pain");
    expect(second.state.answers.has_pain).toBeUndefined();
  });

  it("changes nothing at the very first question", () => {
    const state = initialState("general", "en");
    const back = stepBack(state);
    expect(back.questionId).toBeNull();
    expect(back.removedSlots).toEqual([]);
    expect(back.state).toEqual(state);
  });

  it("does nothing once the interview is over", () => {
    let state = initialState("general", "en");
    state = turn(state, "general.chief_complaint", "stop", [], "stop");
    expect(state.status).toBe("abandoned");
    expect(stepBack(state).questionId).toBeNull();
  });
});

describe("an interview with a doctor's own questions", () => {
  const text = {
    en: "Do you smoke?",
    ur: "کیا آپ سگریٹ پیتے ہیں؟",
    roman_ur: "Kya aap cigarette peete hain?",
    ps: "ایا تاسو سګرټ څکوئ؟",
  };
  const base = intakeTemplateFor("Dentist");
  const own = doctorTemplate(base, [{ key: "own_1", text }]);

  it("uses the list it carries, not the one its field has", () => {
    const state = initialState(base.id, "en", own);
    expect(templateOf(state)).toBe(own);
    expect(templateOf(initialState(base.id, "en"))).toBe(base);

    const answered = turn(state, "intake.own_1", "Yes, ten a day", [
      { slot: "own_1", value: "Ten a day", quote: "ten a day" },
    ]);
    expect(answered.answers.own_1).toMatchObject({ value: "Ten a day" });
    // The field's list does not know the question, so the answer would be lost there.
    const lost = turn(initialState(base.id, "en"), "intake.own_1", "Yes, ten a day", [
      { slot: "own_1", value: "Ten a day", quote: "ten a day" },
    ]);
    expect(lost.answers.own_1).toBeUndefined();
    expect(reopenQuestion(answered, "intake.own_1").removedSlots).toEqual(["own_1"]);
  });
});
