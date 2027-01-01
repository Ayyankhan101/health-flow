/** The page of the call: what each side can reach without leaving the call. */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import { LOCALES } from "@/packages/clinical-protocol";

const state = vi.hoisted(() => ({
  role: "patient" as "patient" | "doctor",
  locale: "en" as string,
  consented: true,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/server/session", () => ({
  requirePage: async () => ({ id: "me", role: state.role }),
}));
vi.mock("@/lib/server/locale", () => ({ getLocale: async () => state.locale }));
vi.mock("@/lib/server/appointments", () => ({}));
vi.mock("@/lib/server/call", () => ({
  callAccess: async () => ({
    appointmentId: "visit",
    startsAt: new Date("2027-01-08T06:00:00.000Z"),
    peerName: "ZQPEER",
  }),
}));
vi.mock("@/lib/server/consent", () => ({
  activeConsent: async () => (state.consented ? { id: "consent" } : null),
}));
vi.mock("@/lib/server/files", () => ({ countPatientFiles: async () => 3 }));

const { default: Call } = await import("@/app/appointments/[id]/call/page");

const page = async () =>
  renderToStaticMarkup(await Call({ params: Promise.resolve({ id: "visit" }) }));

beforeEach(() => {
  Object.assign(state, { role: "patient", locale: "en", consented: true });
});

describe("the page of the call", () => {
  it("lets the patient add a file that the doctor asks for, in every language", async () => {
    for (const locale of LOCALES) {
      state.locale = locale;
      const say = translator(locale);
      const html = await page();
      expect(html).toContain(say("filesTitle"));
      expect(html).toContain(say("filesSaved").replace("{n}", "3"));
      expect(html).not.toContain("check consent");
    }
  });

  it("asks the patient for the permission when it was taken back", async () => {
    state.consented = false;
    expect(await page()).toContain("check consent");
  });

  it("opens the report and the files for the doctor beside the call, not in its place", async () => {
    state.role = "doctor";
    const html = await page();
    const link = /<a[^>]*href="\/appointments\/visit"[^>]*>[^<]*<\/a>/.exec(html)?.[0];
    expect(link).toContain('target="_blank"');
    expect(link).toContain("Report and files");
    expect(html).not.toContain('type="file"');
  });
});
