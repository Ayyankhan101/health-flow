import type { SpecialtyName, SpecialtySlotKey } from "./specialty-questions";

export const LOCALES = ["en", "ur", "roman_ur", "ps"] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(["ur", "ps"]);

export function isRtl(locale: Locale): boolean {
  return RTL_LOCALES.has(locale);
}

export const SECTIONS = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type Section = (typeof SECTIONS)[number];

export const SECTION_LABELS: Record<Section, Record<Locale, string>> = {
  A: {
    en: "Main complaint",
    ur: "بنیادی شکایت",
    roman_ur: "Bunyadi shikayat",
    ps: "اصلي شکایت",
  },
  B: {
    en: "Duration",
    ur: "دورانیہ",
    roman_ur: "Duration",
    ps: "موده",
  },
  C: {
    en: "Details reported by the patient",
    ur: "مریض کی بتائی ہوئی تفصیلات",
    roman_ur: "Mareez ki batayi hui tafseelat",
    ps: "د ناروغ لخوا ورکړل شوې تفصیلات",
  },
  D: {
    en: "Current medicines",
    ur: "موجودہ دوائیں",
    roman_ur: "Mojooda dawiyan",
    ps: "اوسني درمل",
  },
  E: {
    en: "Previous consultation or treatment",
    ur: "پہلے کا مشورہ یا علاج",
    roman_ur: "Pehle ka mashwara ya ilaj",
    ps: "پخوانی مشوره یا درملنه",
  },
  F: {
    en: "Additional information",
    ur: "اضافی معلومات",
    roman_ur: "Izafi maloomat",
    ps: "اضافي معلومات",
  },
  G: {
    en: "Not provided",
    ur: "فراہم نہیں کیا گیا",
    roman_ur: "Faraham nahi kiya gaya",
    ps: "نه دی ورکړل شوې",
  },
};

/** The lines for questions in a doctor's own words. Their label is the question. */
export const OWN_SLOTS = ["own_1", "own_2", "own_3", "own_4", "own_5"] as const;
export type OwnSlotKey = (typeof OWN_SLOTS)[number];

export type SlotKey =
  | "chief_complaint"
  | "onset"
  | "duration"
  | "course"
  | "severity"
  | "has_pain"
  | "pain_location"
  | "associated_symptoms"
  | "current_medicines"
  | "allergies"
  | "past_conditions"
  | "prior_consultation"
  | "additional_information"
  | "main_concern"
  | "sleep_hours"
  | "sleep_onset"
  | "daytime_effect"
  | "mood"
  | "anxiety"
  | "appetite"
  | "prior_treatment"
  | "safety_thoughts"
  | "change_since_last_visit"
  | "adherence"
  | "side_effects"
  | "new_symptoms"
  | "questions_for_doctor"
  | OwnSlotKey
  | SpecialtySlotKey;

export type SlotValueKind = "text" | "duration" | "scale" | "choice" | "list" | "boolean";

export interface SlotDefinition {
  key: SlotKey;
  section: Section;
  kind: SlotValueKind;
  label: Record<Locale, string>;
  options?: ReadonlyArray<{ value: string; label: Record<Locale, string> }>;
  /** Clinician-approved prompt used when the model is unavailable. */
  required: boolean;
  sensitive?: boolean;
}

export interface ChoiceOption {
  value: string;
  label: Record<Locale, string>;
}

export interface QuestionDefinition {
  id: string;
  slot: SlotKey;
  /** Lower runs first. Ties keep declaration order. */
  priority: number;
  text: Record<Locale, string>;
  helper?: Record<Locale, string>;
  /** Declarative branch: the question is only asked when the condition holds. */
  askIf?: {
    slot: SlotKey;
    hasValue?: boolean;
    equals?: readonly string[];
  };
  choices?: readonly ChoiceOption[];
  /** Safety question: answered before the interview may finish. */
  required: boolean;
  /** No longer asked. Kept for drafts that were open when it was replaced. */
  retired?: boolean;
}

export interface TemplateDefinition {
  id: string;
  /** The doctor's field these questions are for, when they are for one. */
  specialty?: SpecialtyName;
  name: Record<Locale, string>;
  /** Slot that must be filled before the interview can complete. */
  completionSlots: readonly SlotKey[];
  questions: readonly QuestionDefinition[];
}

export interface SlotAnswer {
  slot: SlotKey;
  /** Null means the patient explicitly did not provide it. */
  value: string | string[] | number | null;
  status: "provided" | "not_provided";
  sourceUtteranceId: string | null;
  confidence: number;
  /** The patient's own words that the value rests on. */
  quote?: string;
}

export type Intent = "answer" | "skip" | "stop" | "emergency";

export interface SlotUpdate {
  slot: SlotKey;
  value: string | string[] | number | null;
  /** Verbatim span from the patient's utterance. Required for acceptance. */
  quote: string;
}

export interface ExtractionResult {
  intent: Intent;
  /** Whether the words answer the question at all. Left out when the reader cannot tell. */
  answered?: boolean;
  updates: SlotUpdate[];
}

export interface RedFlagRule {
  id: string;
  version: number;
  severity: "emergency" | "urgent";
  /** Matched against normalised utterance text in the patient's language. */
  keywords: Partial<Record<Locale, readonly string[]>>;
  /** Optional structured predicate over collected answers. */
  slotCondition?: {
    slot: SlotKey;
    equals?: readonly string[];
    containsAny?: readonly string[];
  };
  reviewedBy: string | null;
  reviewedAt: string | null;
}
