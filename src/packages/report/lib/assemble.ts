import {
  BANK_VERSION,
  REPORT_DISCLAIMER,
  SECTION_LABELS,
  SECTIONS,
  getSlot,
  getTemplate,
  type Locale,
  type Section,
  type SlotAnswer,
} from "@/packages/clinical-protocol";
import type { EngineState } from "@/packages/interview-engine";

export interface UtteranceRef {
  id: string;
  seq: number;
  text: string;
}

export interface ReportItem {
  slot: string;
  label: string;
  value: string;
  status: "provided" | "not_provided";
  verified: boolean;
  sourceUtteranceId: string | null;
  sourceQuote?: string;
  sourceSeq?: number;
  note?: string;
}

export interface ReportSection {
  section: Section;
  label: string;
  items: ReportItem[];
}

export interface ReportQuality {
  verified: number;
  unverified: number;
  notProvided: number;
  total: number;
}

export interface ReportDraft {
  templateId: string;
  locale: Locale;
  sections: ReportSection[];
  quality: ReportQuality;
  missing: string[];
  disclaimer: string;
  redFlag: { ruleId: string; severity: "emergency" | "urgent" } | null;
  bankVersion: string;
}

export interface AssembleInput {
  state: EngineState;
  locale: Locale;
  utterances: readonly UtteranceRef[];
  redFlag?: { ruleId: string; severity: "emergency" | "urgent" } | null;
}

export const UNVERIFIED_NOTE: Record<Locale, string> = {
  en: "Not confirmed against the patient's own words — read the transcript.",
  ur: "مریض کے اپنے الفاظ سے تصدیق نہیں ہوئی — ٹرانسکرپٹ دیکھیں۔",
  roman_ur: "Mareez ke apne alfaz se tasdeeq nahi hui — transcript dekhein.",
  ps: "د ناروغ د خپلو الفاظو سره تایید نه شوه — ټرانسکرپټ وګورئ.",
};

export const NOT_PROVIDED: Record<Locale, string> = {
  en: "Not provided",
  ur: "فراہم نہیں کیا گیا",
  roman_ur: "Faraham nahi kiya gaya",
  ps: "نه دی ورکړل شوې",
};

function displayValue(answer: SlotAnswer, locale: Locale): string {
  if (answer.status === "not_provided" || answer.value === null) {
    return NOT_PROVIDED[locale];
  }

  const slot = getSlot(answer.slot);
  // A number out of ten gets its scale; the patient's own words stay as said.
  if (slot?.kind === "scale" && /^\d+$/.test(String(answer.value))) {
    return `${answer.value} / 10`;
  }

  const values = Array.isArray(answer.value)
    ? answer.value.map(String)
    : [String(answer.value)];

  if (slot?.options && values.length > 0) {
    return values
      .map((value) => {
        const option = slot.options?.find((entry) => entry.value === value);
        return option ? option.label[locale] : value;
      })
      .join(", ");
  }

  return values.join(", ");
}

export function assembleReport(input: AssembleInput): ReportDraft {
  const { state, locale } = input;
  const template = getTemplate(state.templateId);
  const utteranceById = new Map(
    input.utterances.map((utterance) => [utterance.id, utterance]),
  );

  const itemsBySection = new Map<Section, ReportItem[]>();
  for (const section of SECTIONS) {
    itemsBySection.set(section, []);
  }

  if (template) {
    for (const question of template.questions) {
      const answer = state.answers[question.slot];
      const slot = getSlot(question.slot);
      if (!slot) continue;
      // Nobody asked it, so its silence says nothing about the patient.
      if (question.retired && answer?.status !== "provided") continue;

      const label = slot.label[locale];
      if (!answer) {
        itemsBySection.get(slot.section)!.push({
          slot: slot.key,
          label,
          value: NOT_PROVIDED[locale],
          status: "not_provided",
          verified: false,
          sourceUtteranceId: null,
        });
        continue;
      }

      if (answer.status === "not_provided") {
        itemsBySection.get(slot.section)!.push({
          slot: slot.key,
          label,
          value: NOT_PROVIDED[locale],
          status: "not_provided",
          verified: false,
          sourceUtteranceId: null,
        });
        continue;
      }

      const source = answer.sourceUtteranceId
        ? utteranceById.get(answer.sourceUtteranceId)
        : undefined;

      const item: ReportItem = {
        slot: slot.key,
        label,
        value: displayValue(answer, locale),
        status: "provided",
        verified: Boolean(source),
        sourceUtteranceId: answer.sourceUtteranceId,
      };

      if (source) {
        item.sourceQuote = source.text;
        item.sourceSeq = source.seq;
      } else {
        item.note = UNVERIFIED_NOTE[locale];
      }

      itemsBySection.get(slot.section)!.push(item);
    }
  }

  const missingItems = [...itemsBySection.values()]
    .flat()
    .filter((item) => item.status === "not_provided");

  itemsBySection.set(
    "G",
    missingItems.map((item) => ({
      ...item,
      label: item.label,
      value: NOT_PROVIDED[locale],
    })),
  );

  const sections: ReportSection[] = SECTIONS.map((section) => ({
    section,
    label: SECTION_LABELS[section][locale],
    items: itemsBySection.get(section) ?? [],
  }));

  const allItems = sections
    .filter((section) => section.section !== "G")
    .flatMap((section) => section.items);

  const quality: ReportQuality = {
    verified: allItems.filter((item) => item.verified).length,
    unverified: allItems.filter((item) => item.status === "provided" && !item.verified)
      .length,
    notProvided: allItems.filter((item) => item.status === "not_provided").length,
    total: allItems.length,
  };

  return {
    templateId: state.templateId,
    locale,
    sections,
    quality,
    missing: allItems
      .filter((item) => item.status === "not_provided")
      .map((item) => item.label),
    disclaimer: REPORT_DISCLAIMER[locale],
    redFlag: input.redFlag ?? null,
    bankVersion: BANK_VERSION,
  };
}
