import type { ExtractionResult, SlotUpdate } from "@/packages/clinical-protocol";
import type { ExtractionRequest, LlmProvider } from "./types";

const SKIP =
  /^(skip|no idea|i don'?t know|don'?t know|not sure|nahi pata|maloom nahi|نہیں پتہ|نه پوهیږم)/i;
const STOP = /^(stop|band karo|bas|rok|بس|بند کرو)$/i;
const YES = /^(yes|yeah|yep|haan|han|ha|ہاں|هو)\b/i;
const NO = /^(no|nope|nahi|nahin|na|نہیں|نه)\b/i;
const NUMBER = /(?:^|\s)(10|[0-9])(?:\s*(?:\/|out of)\s*10)?(?:\s|$)/;

function wholeUtterance(request: ExtractionRequest): SlotUpdate | null {
  const text = request.utterance.trim();
  if (!text) return null;
  return { slot: request.question.slot, value: text, quote: text };
}

function choiceUpdate(request: ExtractionRequest): SlotUpdate | null {
  const text = request.utterance.trim();
  const choices = request.question.choices ?? [];

  const haystack = text.toLowerCase();
  for (const choice of choices) {
    const valueNeedle = choice.value.replace(/_/g, " ").toLowerCase();
    if (haystack.includes(valueNeedle) || haystack.includes(choice.label.toLowerCase())) {
      return { slot: request.question.slot, value: choice.value, quote: text };
    }
  }

  if (YES.test(text)) {
    const yes = choices.find((choice) => choice.value === "yes");
    if (yes) return { slot: request.question.slot, value: yes.value, quote: text.slice(0, 12) };
  }
  if (NO.test(text)) {
    const no = choices.find((choice) => choice.value === "no");
    if (no) return { slot: request.question.slot, value: no.value, quote: text.slice(0, 12) };
  }

  return wholeUtterance(request);
}

function listUpdate(request: ExtractionRequest): SlotUpdate | null {
  const text = request.utterance.trim();
  if (!text) return null;
  if (NO.test(text)) {
    return { slot: request.question.slot, value: [], quote: text.slice(0, 12) };
  }
  const parts = text
    .split(/,| and | aur |\bاور\b|\bاو\b/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return { slot: request.question.slot, value: parts, quote: text };
}

function scaleUpdate(request: ExtractionRequest): SlotUpdate | null {
  const match = NUMBER.exec(request.utterance);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  if (Number.isNaN(value)) return null;
  return { slot: request.question.slot, value, quote: match[0].trim() };
}

/**
 * Offline provider used in development, tests and CI. It is intentionally
 * simple: one slot, the slot the interview asked about, and a quote that is
 * always a real substring of the utterance.
 */
export class FakeLlmProvider implements LlmProvider {
  readonly id = "fake";

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const text = request.utterance.trim();

    if (!text) {
      return { intent: "skip", updates: [] };
    }
    if (STOP.test(text)) {
      return { intent: "stop", updates: [] };
    }
    if (SKIP.test(text)) {
      return { intent: "skip", updates: [] };
    }

    let update: SlotUpdate | null = null;
    switch (request.question.kind) {
      case "scale":
        update = scaleUpdate(request);
        break;
      case "choice":
      case "boolean":
        update = choiceUpdate(request);
        break;
      case "list":
        update = listUpdate(request);
        break;
      default:
        update = wholeUtterance(request);
    }

    return {
      intent: "answer",
      updates: update ? [update] : [],
    };
  }
}
