import { writeFileSync } from "node:fs";
import {
  BLOCKED_DIAGNOSES,
  BLOCKED_DRUGS,
  BANK_VERSION,
  CONTENT_REVIEW,
  EMERGENCY_COPY,
  LOCALES,
  NO_DIAGNOSIS_REPLY,
  RED_FLAG_RULES,
  REPORT_DISCLAIMER,
  SECTIONS,
  SECTION_LABELS,
  URGENT_COPY,
  allSlots,
  allTemplates,
  getSlot,
  type Locale,
} from "../src/packages/clinical-protocol";
import { CONSENT_VERSION } from "../src/packages/tenancy";
import { NOT_PROVIDED, UNVERIFIED_NOTE } from "../src/packages/report";
import { PATIENT_COPY } from "../src/i18n/patient";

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
  `# Healthflow protocol review sheet\n\n` +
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

const templateBlocks = allTemplates().map((template) => {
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

// --- Slot labels ------------------------------------------------------------

const slotBlocks = allSlots()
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

// --- Patient UI copy --------------------------------------------------------

const uiFields: Array<keyof (typeof PATIENT_COPY)["en"]> = [
  "consentTitle",
  "consentIntro",
  "consentCheckbox",
  "start",
  "startSpeaking",
  "tapToAnswer",
  "skip",
  "stop",
  "stopBody",
  "completedTitle",
  "completedBody",
  "deliveredTitle",
  "deliveredBody",
  "escalatedBody",
  "emergencyCall",
  "footer",
];

/** Patient-UI strings covered by an earlier sign-off; everything else is
 * rendered with the same ⚠️ marker the red-flag rules use. */
const SIGNED_OFF_UI_FIELDS = new Set<keyof (typeof PATIENT_COPY)["en"]>([
  "consentTitle",
  "consentIntro",
  "consentCheckbox",
  "start",
  "skip",
  "completedTitle",
  "completedBody",
  "emergencyCall",
  "footer",
]);

const uiBlocks = uiFields
  .map((field) => {
    const values = LOCALES.map((locale) => {
      const value = PATIENT_COPY[locale][field];
      const text = Array.isArray(value) ? value.join(" / ") : String(value);
      return `- **${LOCALE_NAMES[locale]}**: ${md(text)}`;
    }).join("\n");
    const reviewed = SIGNED_OFF_UI_FIELDS.has(field) ? "" : " — ⚠️ NOT reviewed";
    return `**${field}**${reviewed}\n${values}`;
  })
  .join("\n\n");

const consentPointsBlocks = LOCALES.map((locale) => {
  const points = PATIENT_COPY[locale].consentPoints
    .map((point, index) => `${index + 1}. ${md(point)}`)
    .join("\n  ");
  return `**${LOCALE_NAMES[locale]}**\n  ${points}`;
}).join("\n\n");

/** The first-run intro (steps plus its button labels) is new and carries no
 * sign-off, so it is rendered with the same ⚠️ marker as unreviewed rules. */
const introBlocks = LOCALES.map((locale) => {
  const steps = PATIENT_COPY[locale].introSteps
    .map((entry, index) => `${index + 1}. **${md(entry.title)}** — ${md(entry.body)}`)
    .join("\n  ");
  return `**${LOCALE_NAMES[locale]}**\n  ${steps}`;
}).join("\n\n");

const introLabels = LOCALES.map(
  (locale) =>
    `- **${LOCALE_NAMES[locale]}**: next = ${md(PATIENT_COPY[locale].introNext)} / skip = ${md(PATIENT_COPY[locale].introSkip)} / done = ${md(PATIENT_COPY[locale].introDone)} / reopen = ${md(PATIENT_COPY[locale].introOpen)}`,
).join("\n");

parts.push(
  section(
    "Patient consent copy (shown before any recording)",
    `Consent points per locale:\n\n${consentPointsBlocks}\n\nOther consent-screen strings:\n\n${uiBlocks}\n\nFirst-run intro — ⚠️ NOT reviewed (added 2026-10-25)\n\n${introBlocks}\n\n${introLabels}`,
  ),
);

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
