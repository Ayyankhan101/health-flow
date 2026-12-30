"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { errorText } from "@/i18n/app";
import { questionProblem } from "@/lib/question-problem";
import type { DoctorQuestions } from "@/lib/server/questions";
import {
  LOCALES,
  MAX_DOCTOR_QUESTIONS,
  MAX_QUESTION_LENGTH,
  OWN_SLOTS,
  type Locale,
  type ReadyQuestion,
} from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import { send } from "./request";

const NAMES: Record<Locale, string> = {
  en: "English",
  ur: "Urdu",
  roman_ur: "Roman Urdu",
  ps: "Pashto",
};
const OTHERS = LOCALES.filter((locale) => locale !== "en");
const EMPTY: Record<Locale, string> = { en: "", ur: "", roman_ur: "", ps: "" };

interface Card {
  id: number;
  /** The ready question it began as. With its words changed it is the doctor's own. */
  ready?: ReadyQuestion;
  text: Record<Locale, string>;
  /** The language the doctor writes in, which the others are translated from. */
  from: Locale;
  /** Filled in by the AI, and not touched or saved since. */
  translated: Locale[];
  /** The words were changed after they were translated. */
  outdated: boolean;
  /** These words are on the server already, so somebody has checked them. */
  saved: boolean;
  checked: boolean;
  open: boolean;
  /** Just added: the cursor goes there. */
  fresh?: boolean;
  problem?: string;
}

const cardOf = (id: number, ready?: ReadyQuestion): Card => ({
  id,
  ready,
  text: ready?.text ?? EMPTY,
  from: "en",
  translated: [],
  outdated: false,
  saved: false,
  checked: false,
  open: false,
});

const isOwn = ({ ready, text }: Card) =>
  !ready || LOCALES.some((locale) => text[locale].trim() !== ready.text[locale]);

/** The doctor's list: ready questions and their own, each in the four languages. */
export default function QuestionsForm({ initial }: { initial: DoctorQuestions }) {
  const router = useRouter();
  const nextId = useRef(initial.questions.length);
  const writeOwn = useRef<HTMLButtonElement>(null);
  const [cards, setCards] = useState<Card[]>(() =>
    initial.questions.map((question, id) =>
      (OWN_SLOTS as readonly string[]).includes(question.key)
        ? { ...cardOf(id), text: question.text, saved: true }
        : cardOf(id, question),
    ),
  );
  const [picked, setPicked] = useState("");
  const [state, setState] = useState<"" | "changed" | "saving" | "saved">("");
  const [translating, setTranslating] = useState<number | null>(null);
  const [problem, setProblem] = useState("");

  const left = initial.ready.filter(
    ({ key }) => !cards.some((card) => !isOwn(card) && card.ready?.key === key),
  );

  function change(next: (cards: Card[]) => Card[]) {
    setCards(next);
    setState("changed");
    setProblem("");
  }
  const changeCard = (id: number, next: (card: Card) => Partial<Card>) =>
    change((all) =>
      all.map((card) => (card.id === id ? { ...card, ...next(card) } : card)),
    );

  function add(ready?: ReadyQuestion) {
    const card = { ...cardOf(nextId.current++, ready), fresh: true };
    change((all) => [...all, card]);
    setPicked("");
  }

  async function translate({ id, from, text }: Card) {
    setTranslating(id);
    const result = await send<{ text: Record<Locale, string> }>(
      "/api/doctor/questions/translate",
      { text: text[from], from },
    );
    setTranslating(null);
    changeCard(id, () =>
      result.ok
        ? {
            text: result.data.text,
            translated: LOCALES.filter((locale) => locale !== from),
            outdated: false,
            saved: false,
            checked: false,
            open: true,
            problem: "",
          }
        : { open: true, problem: errorText("en", result.code) },
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    for (const [index, card] of cards.entries()) {
      const wrong = isOwn(card) ? questionProblem(card.text) : null;
      if (!wrong) continue;
      // Shown at once: a field that is still folded away cannot take the cursor.
      flushSync(() => {
        changeCard(card.id, () => ({ open: true }));
        setProblem(
          `Question ${index + 1}, ${NAMES[wrong.locale]}: ${errorText("en", wrong.code)}`,
        );
      });
      document.getElementById(`question-${card.id}-${wrong.locale}`)?.focus();
      return;
    }
    setState("saving");
    setProblem("");
    const result = await send("/api/doctor/questions", {
      questions: cards.map((card) =>
        isOwn(card)
          ? { text: card.text, translated: card.translated }
          : { key: card.ready!.key },
      ),
    });
    if (!result.ok) {
      setState("changed");
      setProblem(errorText("en", result.code));
      return;
    }
    // What was typed while it was being saved is a new change, not a saved one.
    setCards((all) =>
      all.map((card) =>
        cards.some(({ id, text }) => id === card.id && text === card.text)
          ? {
              ...card,
              saved: isOwn(card),
              translated: [],
              outdated: false,
              checked: false,
            }
          : card,
      ),
    );
    setState((now) => (now === "saving" ? "saved" : now));
    router.refresh();
  }

  function remove(id: number) {
    flushSync(() => change((all) => all.filter((card) => card.id !== id)));
    writeOwn.current?.focus();
  }

  const field = (card: Card, locale: Locale) => (
    <div key={locale} className="field">
      <span className="tools">
        <label htmlFor={`question-${card.id}-${locale}`}>{NAMES[locale]}</label>
        {card.translated.includes(locale) && (
          <span id={`note-${card.id}-${locale}`} className="tag pending">
            {card.outdated
              ? "Made from your earlier words. Translate again."
              : "Translated by computer. Please check."}
          </span>
        )}
      </span>
      <textarea
        id={`question-${card.id}-${locale}`}
        aria-describedby={
          card.translated.includes(locale) ? `note-${card.id}-${locale}` : undefined
        }
        rows={2}
        lang={locale === "roman_ur" ? "ur-Latn" : locale}
        dir={locale === "ur" || locale === "ps" ? "rtl" : "ltr"}
        maxLength={MAX_QUESTION_LENGTH}
        readOnly={translating === card.id}
        autoFocus={card.fresh && locale === "en"}
        value={card.text[locale]}
        onChange={(event) => {
          const typed = event.target.value.replace(/\s*[\r\n]+\s*/g, " ");
          changeCard(card.id, ({ text, from, translated, outdated }) => ({
            text: { ...text, [locale]: typed },
            // Correcting a translation does not make it the text to translate from.
            from: translated.length ? from : locale,
            outdated: outdated || (translated.length > 0 && locale === from),
            translated: translated.filter((entry) => entry !== locale),
            saved: false,
            checked: false,
            problem: "",
          }));
        }}
      />
    </div>
  );

  return (
    <div className="stack">
      <form className="stack" onSubmit={save}>
        {cards.map((card, index) => (
          <section
            key={card.id}
            className="panel stack"
            aria-label={`Question ${index + 1}`}
          >
            <div className="spread">
              <h2>Question {index + 1}</h2>
              <span className={isOwn(card) ? "tag" : "tag off"}>
                {isOwn(card) ? "Your own words" : "Ready question"}
              </span>
            </div>
            {field(card, "en")}
            <details
              open={card.open}
              onToggle={(event) => {
                const { open } = event.currentTarget;
                setCards((all) =>
                  all.map((entry) =>
                    entry.id === card.id && entry.open !== open
                      ? { ...entry, open }
                      : entry,
                  ),
                );
              }}
            >
              <summary>Other languages</summary>
              <div className="stack">{OTHERS.map((locale) => field(card, locale))}</div>
            </details>
            {card.problem && (
              <p className="error" role="alert">
                {card.problem}
              </p>
            )}
            {isOwn(card) && !card.saved && (
              <label className="check">
                <input
                  type="checkbox"
                  required
                  checked={card.checked}
                  onChange={(event) => {
                    const { checked } = event.target;
                    changeCard(card.id, () => ({ checked }));
                  }}
                />
                <span>
                  I have checked that all four languages ask the same thing. For a
                  language I cannot read, I asked somebody who can.
                </span>
              </label>
            )}
            <div className="tools">
              {initial.canTranslate && isOwn(card) && (
                <button
                  type="button"
                  className="btn mini alt"
                  disabled={translating !== null || !card.text[card.from].trim()}
                  onClick={() => translate(card)}
                >
                  {translating === card.id
                    ? "Translating…"
                    : `Translate from ${NAMES[card.from]}`}
                </button>
              )}
              <button
                type="button"
                className="btn mini outline"
                onClick={() => remove(card.id)}
              >
                Remove
              </button>
            </div>
          </section>
        ))}

        {cards.length < MAX_DOCTOR_QUESTIONS && (
          <section className="panel stack" aria-label="Add a question">
            <h2>Add a question</h2>
            <label className="field">
              Ready questions
              <select value={picked} onChange={(event) => setPicked(event.target.value)}>
                <option value="">Choose one</option>
                {left.map(({ key, text }) => (
                  <option key={key} value={key}>
                    {text.en}
                  </option>
                ))}
              </select>
            </label>
            <div className="tools">
              <button
                type="button"
                className="btn mini"
                disabled={!picked}
                onClick={() => add(left.find(({ key }) => key === picked))}
              >
                Add this question
              </button>
              <button
                ref={writeOwn}
                type="button"
                className="btn mini outline"
                onClick={() => add()}
              >
                Write my own question
              </button>
            </div>
          </section>
        )}

        <div className="quiet">
          <p>
            Do not ask for identity card numbers or addresses. The answers go to the AI
            service that sorts them.
          </p>
          <p>
            Do not name an illness or a medicine. A “yes” to a question in your own words
            raises no emergency warning.
          </p>
        </div>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        {state === "saved" && (
          <p className="success" role="status">
            Questions saved.
          </p>
        )}
        <div className="tools">
          <button
            type="submit"
            className="btn"
            disabled={state === "saving" || translating !== null}
          >
            {state === "saving" ? "Saving…" : "Save my questions"}
          </button>
          {state === "changed" && <span className="tag pending">Not saved yet</span>}
        </div>
      </form>
      {initial.own && (
        <div className="tools">
          <ActionButton
            url="/api/doctor/questions"
            method="DELETE"
            className="btn outline"
            ask="Delete your list and use the standard questions of your field?"
            onDone={() => window.location.reload()}
          >
            Use the standard questions
          </ActionButton>
        </div>
      )}
    </div>
  );
}
