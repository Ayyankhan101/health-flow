import { writeFileSync } from "node:fs";
import {
  BLOCKED_DIAGNOSES,
  BLOCKED_DRUGS,
  BLOCKED_NAMES,
  BANK_VERSION,
  CONTENT_REVIEW,
  EMERGENCY_COPY,
  LOCALES,
  NO_DIAGNOSIS_REPLY,
  RED_FLAG_RULES,
  REPORT_DISCLAIMER,
  SECTIONS,
  SECTION_LABELS,
  SPECIALTY_QUESTIONS,
  SPECIALTY_REVIEW,
  URGENT_COPY,
  allSlots,
  allTemplates,
  getSlot,
  type Locale,
} from "../src/packages/clinical-protocol";
import { CONSENT_VERSION } from "../src/packages/tenancy";
import { NOT_PROVIDED, UNVERIFIED_NOTE } from "../src/packages/report";
import { APP_COPY } from "../src/i18n/app";

/**
 * Renders everything a named clinician must sign off before the pilot can go
 * live: red-flag rules, the question bank and labels, patient-facing copy, and
 * the guardrail lists. Output: docs/protocol-review-<bankVersion>.md
 *
 * Run with: npm run review:sheet
 * The document must be regenerated whenever BANK_VERSION changes — the
 * compiled sheet records exactly what was reviewed, and the tests pin the
 * version, so content cannot drift after sign-off.
 */

const OUT_PATH = `docs/protocol-review-${BANK_VERSION}.md`;

const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ur: "اردو (Urdu)",
  roman_ur: "Roman Urdu",
  ps: "پښتو (Pashto)",
};

function section(title: string, body: string): string {
  return `## ${title}\n\n${body}`;
}

function md(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, " · ");
}

function listPerLocale(
  title: Record<Locale, string>,
  indent = "  ",
): string {
  return LOCALES.map((locale) => `${indent}- **${LOCALE_NAMES[locale]}**: ${md(title[locale])}`).join("\n");
}

const parts: string[] = [];

parts.push(
  `# Shifa Flow protocol review sheet\n\n` +
    `**Question bank version:** ${BANK_VERSION}\n` +
    `**Consent version:** ${CONSENT_VERSION}\n` +
    `**Current review state:** reviewed by \`${CONTENT_REVIEW.reviewedBy ?? "— (none — not cleared for live patients)"}\`` +
    ` at ${CONTENT_REVIEW.reviewedAt ?? "—"}, locales signed off: ` +
    `${CONTENT_REVIEW.reviewedLocales.length === 0 ? "none" : CONTENT_REVIEW.reviewedLocales.join(", ")}\n` +
    `**Review note:** ${CONTENT_REVIEW.note}\n\n` +
    `> Sign-off rule (from the bank's own documentation): nothing in this sheet is cleared for live ` +
    `patient use until a named clinician reviews it. Fill the sign-off block at the end, then record ` +
    `the reviewer name, date and reviewed locales in \`src/packages/clinical-protocol/lib/bank-meta.ts\`.\n`,
);

// --- Red-flag rules ---------------------------------------------------------

const ruleRows = RED_FLAG_RULES.map((rule) => {
  const keywords = LOCALES.map((locale) => {
    const list = (rule.keywords[locale] ?? []).join(", ");
    return list ? `**${LOCALE_NAMES[locale]}**: ${md(list)}` : null;
  })
    .filter(Boolean)
    .join(" · ");
  const reviewed = rule.reviewedBy ? `✅ ${rule.reviewedBy}` : "⚠️ NOT reviewed";
  return `### ${rule.id} — severity: **${rule.severity}** — ${reviewed}\n\nPick-up phrases: ${keywords}\n`;
});

parts.push(
  section(
    "Red-flag rules (clinical escalation logic)",
    `${RED_FLAG_RULES.length} rules fire in code before any model is involved. Each rule needs clinician ` +
      `approval of the pick-up phrases, the negation behaviour, and the severity class.\n\n${ruleRows.join("\n")}`,
  ),
);

// --- Question bank ----------------------------------------------------------

// The questions by doctor's field have a section of their own below.
const templateBlocks = allTemplates().filter((template) => !template.specialty).map((template) => {
  const header = `### Template: ${template.id}\n\n` +
    `${template.questions.length} questions, skipped answers are shown as "not provided" and are never inferred.\n\n`;
  const questions = template.questions
    .map((question, index) => {
      const choices =
        question.choices && question.choices.length > 0
          ? question.choices
              .map((choice) =>
                LOCALES.map(
                  (locale) => `${choice.value} = ${md(choice.label[locale])}`,
                ).join(" / "),
              )
              .map((line) => `  - ${line}`)
              .join("\n")
          : null;
      return (
        `**${index + 1}. ${question.id}** (slot: \`${question.slot}\`, kind: ${getSlot(question.slot)?.kind ?? "text"})\n` +
        listPerLocale(question.text) +
        (choices ? `\n  Options:\n${choices}` : "")
      );
    })
    .join("\n\n");
  return header + questions;
});

parts.push(
  section(
    "Interview questions shown to patients",
    templateBlocks.join("\n\n"),
  ),
);

// --- Questions by doctor's field ---------------------------------------------

const fieldBlocks = SPECIALTY_QUESTIONS.map((set) => {
  const review = SPECIALTY_REVIEW[set.specialty];
  const state = review.reviewedBy
    ? `✅ ${review.reviewedBy}, ${review.reviewedAt}, languages: ${review.reviewedLocales.join(", ")}`
    : "⚠️ NOT reviewed: these are samples, written without a doctor";
  const questions = set.questions
    .filter((question) => !question.retired)
    .map((question, index) => `**${index + 1}.** (\`${question.key}\`)\n${listPerLocale(question.text)}`)
    .join("\n\n");
  return `### ${set.specialty} — ${state}\n\n${questions}`;
});

parts.push(
  section(
    "Questions by doctor's field",
    `After describing the problem, a patient is asked only the five for the field of their doctor. ` +
      `Anything they already said is not asked again.\n\n` +
      `The common questions (\`intake.common\` above: how long, how bad, medicines, allergies, already seen ` +
      `a doctor) are **not asked**. They are filed when the patient mentions them, and the doctor's page ` +
      `says when medicines or allergies were not asked. Please say whether that is acceptable for your field.\n\n` +
      `Please also answer this for each question: **is there an answer that means the patient must go to ` +
      `an emergency department now?** Today a plain "yes" to any of them raises no warning.\n\n` +
      fieldBlocks.join("\n\n"),
  ),
);

// --- Slot labels ------------------------------------------------------------

const fieldKeys = new Set<string>(
  SPECIALTY_QUESTIONS.flatMap((set) => set.questions.map((question) => question.key)),
);

const slotBlocks = allSlots()
  // In the report, a question by field is its own label, and is printed above.
  .filter((slot) => !fieldKeys.has(slot.key))
  .map((slot) => {
    const options =
      slot.options && slot.options.length > 0
        ? `\n  Options:\n` +
          slot.options
            .map(
              (option) =>
                `  - ${option.value}: ` +
                LOCALES.map((locale) => `${locale} = ${md(option.label[locale])}`).join(" / "),
            )
            .join("\n")
        : "";
    return (
      `- **${slot.key}** (section ${slot.section}, kind: ${slot.kind})\n` +
      listPerLocale(slot.label) +
      options
    );
  })
  .join("\n");

parts.push(
  section(
    "Report item labels",
    `These labels appear in the pre-consultation report the doctor reads and in the patient's copy ${""}of the questions.\n\n${slotBlocks}`,
  ),
);

// --- Protocol copy ----------------------------------------------------------

const copyPerLocale = (title: Record<Locale, string>) =>
  listPerLocale(title);

parts.push(
  section(
    "Report and emergency copy",
    [
      `**Diagnostic disclaimer**\n${copyPerLocale(REPORT_DISCLAIMER)}`,
      `**Emergency instruction (severity: emergency)**\n${copyPerLocale(
        Object.fromEntries(
          LOCALES.map((locale) => [locale, EMERGENCY_COPY[locale].body]),
        ) as Record<Locale, string>,
      )}`,
      `**Urgent instruction (severity: urgent)**\n${copyPerLocale(
        Object.fromEntries(
          LOCALES.map((locale) => [locale, URGENT_COPY[locale].body]),
        ) as Record<Locale, string>,
      )}`,
      `**Not provided**\n${copyPerLocale(NOT_PROVIDED)}`,
      `**Unverified note**\n${copyPerLocale(UNVERIFIED_NOTE)}`,
      `**Refusal to answer diagnosis/medicine questions**\n${copyPerLocale(NO_DIAGNOSIS_REPLY)}`,
    ].join("\n\n"),
  ),
);

// --- Names a question must not use --------------------------------------------

parts.push(
  section(
    "Names a doctor's own question must not use",
    `A question that names one of these is refused, in the language it is written in. ⚠️ NOT reviewed. ` +
      `Please check each name as a native speaker: is it right, is a common one missing, and does any of ` +
      `them also mean something harmless?\n\n` +
      `| English | Urdu | Roman Urdu | Pashto |\n| --- | --- | --- | --- |\n` +
      BLOCKED_NAMES.map((row) =>
        `| ${[row.en, row.ur, row.roman_ur, row.ps].map((names) => md(names.join(", "))).join(" | ")} |`,
      ).join("\n"),
  ),
);

// --- Section letters --------------------------------------------------------

parts.push(
  section(
    "Report sections",
    SECTIONS.map(
      (key) =>
        `- **${key}**: ` + LOCALES.map((locale) => `${locale} = ${md(SECTION_LABELS[key][locale])}`).join(" / "),
    ).join("\n"),
  ),
);

// --- Interface copy ---------------------------------------------------------

/** None of the interface strings has a clinical or native-speaker sign-off yet. */
const uiBlocks = Object.entries(APP_COPY)
  .map(([key, copy]) => `**${key}** — ⚠️ NOT reviewed\n${listPerLocale(copy)}`)
  .join("\n\n");

parts.push(section("Interface copy (consent, intake, visits and records)", uiBlocks));

// --- Sign-off block ---------------------------------------------------------

const signOff = LOCALES.map(
  (locale) =>
    `| ${LOCALE_NAMES[locale]} | ☐ | ☐ | |`,
);

parts.push(
  `\n## Sign-off\n\nThis page was generated from the bank at version **${BANK_VERSION}**. Content is ` +
    `pinned by tests (\`src/packages/clinical-protocol/tests\`), so whatever a clinician approves here ` +
    `must still be present at merge time — raise BANK_VERSION and re-sign if content changes.\n\n` +
    `| Locale | Questions + rules | Patient copy | Reviewer name | Date | Notes |\n` +
    `| --- | --- | --- | --- | --- | --- |\n` +
    signOff.join("\n") +
    `\n`,
);

writeFileSync(OUT_PATH, parts.join("\n") + "\n", "utf8");
console.log(`Wrote ${OUT_PATH}`);
