import { cookies } from "next/headers";
import { resolveLocale } from "@/i18n/locale";
import type { Locale } from "@/packages/clinical-protocol";
import { currentUser } from "./session";

export const LOCALE_COOKIE = "hf_lang";

/** The language picked on this device, else the account's. */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return resolveLocale(chosen ?? (await currentUser())?.locale);
}
