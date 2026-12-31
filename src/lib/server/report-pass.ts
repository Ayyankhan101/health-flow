import { decryptString, encryptString } from "@/lib/crypto";
import { SESSION_MAX_MS } from "@/packages/tenancy";

const PASS = "report-pass:";

/**
 * Shows that this patient has this report on their screen: they gave their password for
 * it, or they have just finished it. The page keeps the pass in its memory only, so it is
 * gone when the page is.
 */
export function reportPass(patientId: string, submissionId: string): string {
  const until = Date.now() + SESSION_MAX_MS;
  return encryptString(PASS + JSON.stringify([patientId, submissionId, until]));
}

export function passOpens(
  pass: string,
  patientId: string,
  submissionId: string,
): boolean {
  try {
    const opened = decryptString(pass);
    if (!opened.startsWith(PASS)) return false;
    const [who, report, until] = JSON.parse(opened.slice(PASS.length)) as unknown[];
    return who === patientId && report === submissionId && Date.now() < Number(until);
  } catch {
    return false;
  }
}
