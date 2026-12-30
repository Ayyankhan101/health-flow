import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { symptomSubmission } from "@/db/schema";
import { decryptString, encryptString } from "@/lib/crypto";
import { textsForEnglish, type English } from "@/lib/english";
import { createEnglishTranslator, type EnglishTranslator } from "@/packages/llm";
import type { Tx } from "./audit";
import type { ReportContent } from "./reports";

/** More than a patient writes; what is over it waits for the doctor's button. */
const MAX_LETTERS = 12_000;

const missingFrom = (content: ReportContent, english: English) =>
  textsForEnglish(content).filter((text) => !Object.hasOwn(english, text));

/** The English kept for an intake. */
export async function englishOf(
  submissionId: string,
  executor: Tx | typeof db = db,
): Promise<English> {
  const [row] = await executor
    .select({ cipher: symptomSubmission.englishCipher })
    .from(symptomSubmission)
    .where(eq(symptomSubmission.id, submissionId));
  return row?.cipher ? (JSON.parse(decryptString(row.cipher)) as English) : {};
}

/** Without a service there is nothing behind the doctor's button. */
export const canTranslate = () => createEnglishTranslator() !== null;

export const isInEnglish = (content: ReportContent, english: English) =>
  missingFrom(content, english).length === 0;

/** Asks once for all that is missing. Throws when the service gives nothing usable. */
export async function translateMissing(
  content: ReportContent,
  english: English,
  translator: EnglishTranslator,
): Promise<English> {
  let letters = 0;
  const texts = missingFrom(content, english).filter((text) => {
    letters += text.length;
    return letters <= MAX_LETTERS;
  });
  const reply = await translator.toEnglish({ texts, locale: content.locale });
  const made = texts.flatMap((text, index) =>
    reply[index] ? [[text, reply[index]] as const] : [],
  );
  if (made.length === 0) throw new Error("No text could be translated");
  return Object.fromEntries(made);
}

/**
 * Keeps new English beside what is there, for the texts the report still holds. Under
 * the report's lock: the patient can send again while the doctor's request runs.
 */
export async function keepEnglish(
  tx: Tx,
  submissionId: string,
  content: ReportContent,
  made: English,
): Promise<English> {
  const all = { ...(await englishOf(submissionId, tx)), ...made };
  const english = Object.fromEntries(
    textsForEnglish(content).flatMap((text) =>
      Object.hasOwn(all, text) ? [[text, all[text]!] as const] : [],
    ),
  );
  await tx
    .update(symptomSubmission)
    .set({
      englishCipher:
        Object.keys(english).length > 0 ? encryptString(JSON.stringify(english)) : null,
    })
    .where(eq(symptomSubmission.id, submissionId));
  return english;
}
