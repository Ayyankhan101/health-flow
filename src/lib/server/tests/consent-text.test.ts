/** The permission belongs to one text: a new text is asked for again. */
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as consentRoute from "@/app/api/consent/route";
import IntakePage from "@/app/intake/page";
import ProfilePage from "@/app/profile/page";
import { db } from "@/db/client";
import { consentRecord, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { APP_COPY, translator } from "@/i18n/app";
import { CONSENT_COMPANIES, CONSENT_VERSION } from "@/packages/tenancy";
import { login } from "../accounts";
import { activeConsent, grantConsent, withdrawConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { PASSWORD, aPatient } from "./fixtures";

const session = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      session.token && !name.includes("locale") ? { value: session.token } : undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

const t = translator("en");
const LOCALES = ["en", "ur", "roman_ur", "ps"] as const;
let patientId: string;

const html = async (page: Promise<unknown>) =>
  renderToStaticMarkup((await page) as ReactElement).replaceAll("&#x27;", "'");
/** The page is one component deeper: a patient's and a doctor's differ. */
const profilePage = async () => {
  const shown = await ProfilePage();
  return html((shown.type as (props: unknown) => Promise<unknown>)(shown.props));
};
const intakePage = () => html(IntakePage({ searchParams: Promise.resolve({}) }));
const agreeTo = (text?: unknown) =>
  consentRoute.POST(
    new Request("http://localhost/api/consent", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ text }),
    }),
  );
/** What a patient has who agreed before the text named the companies. */
const agreedBefore = () =>
  db
    .insert(consentRecord)
    .values({ patientId, consentVersion: "mvp-2026-12-26", locale: "en" });

beforeEach(async () => {
  await resetDatabase();
  patientId = await aPatient();
  const [account] = await db
    .select()
    .from(userAccount)
    .where(eq(userAccount.id, patientId));
  session.token = (
    await login({ identifier: account!.email!, password: PASSWORD })
  ).token;
});

describe("the consent text", () => {
  it("has a new version whenever a word of it changes", () => {
    const text = LOCALES.map((locale) => APP_COPY.consentLabel[locale]).join("\n");
    const mark = createHash("sha256").update(text).digest("hex").slice(0, 16);
    // Another mark? Raise CONSENT_VERSION too, so that everybody is asked again.
    expect({ version: CONSENT_VERSION, mark }).toEqual({
      version: "mvp-2027-01-01",
      mark: "bdff2f8a979c1bfd",
    });
  });

  it.each(LOCALES)("names each outside company in %s", (locale) => {
    expect(Object.values(CONSENT_COMPANIES)).toEqual(["Microsoft Azure", "Groq"]);
    for (const company of Object.values(CONSENT_COMPANIES)) {
      expect(APP_COPY.consentLabel[locale]).toContain(company);
    }
  });
});

describe("a patient who agreed to an earlier text", () => {
  it("is asked again before anything goes to a company", async () => {
    await grantConsent(patientId, { locale: "en" });
    const draft = await startIntake(patientId, {
      description: "I have a cough",
      locale: "en",
    });
    await db.update(consentRecord).set({ consentVersion: "mvp-2026-12-26" });

    await expect(
      answerFollowUp(patientId, draft.submissionId, { text: "two days" }),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect(await intakePage()).toContain(t("consentLabel"));
  });

  it("reads the new text in the profile and can agree there", async () => {
    await agreedBefore();
    const before = await profilePage();
    expect(before).toContain(t("consentNotGiven"));
    expect(before).toContain(t("consentLabel"));
    expect(before).toContain(`>${t("giveConsent")}</button>`);
    expect(before).not.toContain(t("withdrawConsent"));

    expect((await agreeTo(t("consentLabel"))).status).toBe(200);
    const after = await profilePage();
    expect(after).toContain(t("consentGiven"));
    expect(after).toContain(t("withdrawConsent"));
    expect(after).not.toContain(`>${t("giveConsent")}</button>`);
  });

  it("takes back every version at once", async () => {
    await agreedBefore();
    await grantConsent(patientId, { locale: "en" });
    await withdrawConsent(patientId);
    const rows = await db.select().from(consentRecord);
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.withdrawnAt !== null)).toBe(true);
  });
});

describe("agreeing", () => {
  it.each(LOCALES)(
    "records the language of the text that was read: %s",
    async (locale) => {
      expect((await agreeTo(APP_COPY.consentLabel[locale])).status).toBe(200);
      expect(await activeConsent(patientId)).toMatchObject({
        locale,
        consentVersion: CONSENT_VERSION,
      });
    },
  );

  // A page that was open during a release still shows the text from before it.
  it.each([["I agree to an older text."], [undefined], [7]])(
    "is refused for a text that is not the present one: %s",
    async (text) => {
      const response = await agreeTo(text);
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: "consent_changed" });
      expect(await activeConsent(patientId)).toBeNull();
    },
  );
});
