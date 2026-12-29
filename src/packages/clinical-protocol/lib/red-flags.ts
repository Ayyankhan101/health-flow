import { clausesOf, isDenied, normalizeText } from "./denial";
import { LOCALES, type Locale, type RedFlagRule, type SlotAnswer } from "./types";

/**
 * Clinician-approval status is tracked per rule. Rules with a null `reviewedBy`
 * must be reviewed before any live patient use; `tests/red-flags.test.ts` keeps
 * the version and the emergency set pinned so a rule cannot vanish silently.
 */
export const RED_FLAG_RULES: readonly RedFlagRule[] = [
  {
    id: "chest_pain",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["chest pain", "pain in my chest", "pressure in my chest", "pain in the chest"],
      ur: ["سینے میں درد", "سینے میں دباؤ"],
      roman_ur: ["seene mein dard", "seene mein dabao", "chhati mein dard"],
      ps: ["د سینې درد", "په سینه کې درد"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "breathless_at_rest",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "cannot breathe",
        "can't breathe",
        "cannot catch my breath",
        "severe breathlessness",
        "shortness of breath",
      ],
      ur: ["سانس نہیں آ رہی", "سانس لینے میں شدید دشواری"],
      roman_ur: ["saans nahi aa rahi", "saans lene mein shadeed dushwari"],
      ps: ["نفس نه رسیږي", "په ساه اخیستو کې سخت مشکل"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "severe_bleeding",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "heavy bleeding",
        "bleeding a lot",
        "severe bleeding",
        "blood is not stopping",
      ],
      ur: ["زیادہ خون بہنا", "خون رک نہیں رہا"],
      roman_ur: ["khoon bahut aa raha", "khoon ruk nahi raha", "zyada khoon"],
      ps: ["ډېره وینه", "وینه نه بندېږي"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "stroke_signs",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "face drooping",
        "slurred speech",
        "cannot move my arm",
        "weakness on one side",
      ],
      ur: ["منہ ٹیڑھا", "زبان لڑکھڑا", "ایک طرف کمزوری"],
      roman_ur: ["munh tedha", "zaban ladkhadana", "ek taraf kamzori"],
      ps: ["خوله کږه", "ژبه ګنګسیږي", "په یوه خوا کمزوري"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "worst_headache",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["worst headache", "worst headache of my life", "sudden severe headache"],
      ur: ["زندگی کا سب سے زیادہ سر درد", "اچانک شدید سر درد"],
      roman_ur: ["zindagi ka sab se zyada sar dard", "achanak shadeed sar dard"],
      ps: ["د ژوند تر ټولو سخت سر درد", "ناڅاپه سخت سر درد"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "suicidal_ideation",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["kill myself", "end my life", "harm myself", "better off dead", "want to die"],
      ur: ["خودکشی", "خود کو نقصان", "مر جانا چاہتا"],
      roman_ur: ["khudkushi", "khud ko nuqsan", "mar jaana chahta", "marna chahta"],
      ps: ["ځان وژنه", "ځان ته زیان", "مړ کېدل غواړم"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "seizure",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["seizure", "convulsion", "fits"],
      ur: ["دورہ", "مرگی کا دورہ"],
      roman_ur: ["daura", "mirgi ka daura"],
      ps: ["مرګۍ", "تشنج"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "pregnancy_bleeding",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["pregnant and bleeding", "bleeding during pregnancy"],
      ur: ["حمل میں خون"],
      roman_ur: ["hamal mein khoon", "pregnancy mein bleeding"],
      ps: ["په امیندوارۍ کې وینه"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "high_fever",
    version: 1,
    severity: "urgent",
    keywords: {
      en: ["104 fever", "105 fever", "very high fever", "fever of 104"],
      ur: ["تیز بخار", "بہت زیادہ بخار"],
      roman_ur: ["tez bukhar", "bohat zyada bukhar"],
      ps: ["لوړه تبه", "ډېره تبه"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "persistent_vomiting",
    version: 1,
    severity: "urgent",
    keywords: {
      en: ["vomiting continuously", "cannot keep anything down", "vomiting for two days"],
      ur: ["مسلسل الٹی", "کچھ برداشت نہیں ہو رہا"],
      roman_ur: ["musalsal ulti", "kuch bardasht nahi ho raha"],
      ps: ["دوامداره کانګې", "هیڅ نه شي ساتلای"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
];

/**
 * Returns the first matching rule. Emergency rules win over urgent ones so a
 * patient who mentions both gets the emergency route.
 */
export function evaluateRedFlags(
  text: string,
  locale: Locale,
  answers: readonly SlotAnswer[] = [],
): RedFlagRule | null {
  const clauses = clausesOf(text);
  const ordered = [...RED_FLAG_RULES].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "emergency" ? -1 : 1,
  );

  for (const rule of ordered) {
    const keywords = rule.keywords[locale] ?? [];
    for (const keyword of keywords) {
      const needle = normalizeText(keyword);
      if (!needle) continue;
      for (const [at, clause] of clauses.entries()) {
        // A line break can fall inside the words of a symptom.
        const line = clause.replace(/\n/g, " ");
        let start = line.indexOf(needle);
        while (start !== -1) {
          if (!isDenied(clauses, at, start, needle, locale)) return rule;
          start = line.indexOf(needle, start + 1);
        }
      }
    }

    if (rule.slotCondition) {
      const answer = answers.find((entry) => entry.slot === rule.slotCondition?.slot);
      if (answer && answer.status === "provided") {
        const values = Array.isArray(answer.value)
          ? answer.value.map(String)
          : [String(answer.value)];
        const equals = rule.slotCondition.equals ?? [];
        const contains = rule.slotCondition.containsAny ?? [];
        if (
          values.some((value) => equals.includes(value)) ||
          values.some((value) =>
            contains.some((term) => normalizeText(value).includes(normalizeText(term))),
          )
        ) {
          return rule;
        }
      }
    }
  }

  return null;
}

/**
 * People type in whichever language comes to hand, whatever the screen is set
 * to, so every language's keywords are checked. An emergency beats an urgent hit.
 */
export function evaluateRedFlagsAnyLanguage(
  text: string,
  selected: Locale,
  answers: readonly SlotAnswer[] = [],
): RedFlagRule | null {
  let urgent: RedFlagRule | null = null;
  for (const locale of [selected, ...LOCALES.filter((entry) => entry !== selected)]) {
    const rule = evaluateRedFlags(text, locale, answers);
    if (rule?.severity === "emergency") return rule;
    urgent ??= rule;
  }
  return urgent;
}

export function emergencyRuleCount(): number {
  return RED_FLAG_RULES.filter((rule) => rule.severity === "emergency").length;
}
