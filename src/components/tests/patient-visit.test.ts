import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { PatientVisit } from "@/lib/server/visit";
import { LOCALES, type Locale } from "@/packages/clinical-protocol";

const state = vi.hoisted(() => ({ visit: {} as unknown, locale: "en" as string }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/server/visit", () => ({ patientVisit: async () => state.visit }));
vi.mock("@/lib/server/locale", () => ({ getLocale: async () => state.locale }));
vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));

const { default: PatientVisitPage } = await import("../PatientVisit");

const t = translator("en");

/** Answers sent, fee not paid, and the call opens later: right after the summary. */
const unpaid: PatientVisit = {
  id: "visit",
  doctorId: "doctor",
  doctorName: "Dr. Bilal",
  specialty: "Dermatologist",
  startsAt: new Date("2027-01-08T06:00:00.000Z"),
  durationMinutes: 20,
  status: "confirmed",
  submissionId: "submission",
  canAddReport: false,
  canJoin: false,
  opensAt: new Date("2027-01-08T05:50:00.000Z"),
  awaitsPayment: true,
  canPay: true,
  payBy: new Date("2027-01-04T10:45:00.000Z"),
  lapsed: false,
  hasFee: true,
  fee: { amountMinor: 200000, currency: "PKR" },
};
const paid: PatientVisit = {
  ...unpaid,
  awaitsPayment: false,
  canPay: false,
  payBy: null,
};
/** The 15 minutes are over and nobody has taken the time yet. */
const lapsed: PatientVisit = { ...unpaid, payBy: null, lapsed: true };
/** Nobody paid, and the booked time has passed. */
const over: PatientVisit = {
  ...unpaid,
  opensAt: null,
  canPay: false,
  payBy: null,
};

async function page(visit: PatientVisit, locale: Locale = "en", justSent = false) {
  state.visit = visit;
  state.locale = locale;
  return renderToStaticMarkup(
    await PatientVisitPage({ patientId: "patient", id: "visit", justSent }),
  );
}

describe("paying after the answers are sent", () => {
  it("is a page of its own: the doctor, the fee, the button, and that it is a demo", async () => {
    const html = await page(unpaid);
    expect(html).toContain(`>${t("payTitle")}</h1>`);
    for (const part of ["Dr. Bilal", "PKR 2,000", t("payTestMode"), t("payFirst")]) {
      expect(html).toContain(part);
    }
    expect(html).toContain(`>${t("payNow")}</button>`);
    // One thing to do here: the steps already done are not asked about again.
    expect(html).not.toContain(t("stepReview"));
    expect(html).not.toContain(t("processDone"));
  });

  it("is not offered for a visit that is not coming, which says what became of it", async () => {
    for (const [status, label] of [
      ["cancelled", t("statusCancelled")],
      ["missed", t("statusMissed")],
    ] as const) {
      const html = await page({ ...over, status });
      expect(html, status).not.toContain(t("payTitle"));
      expect(html, status).not.toContain(t("payNow"));
      expect(html, status).toContain(`>${label}</span>`);
    }
    expect(await page({ ...unpaid, opensAt: null })).not.toContain(t("payTitle"));
  });

  it("never asks for a card, an account or any other detail", async () => {
    expect(await page(unpaid)).not.toMatch(/<(input|select|textarea)/);
  });
});

describe("after the payment", () => {
  it("says the process is completed, then to wait for the appointment and when", async () => {
    const html = await page(paid);
    const parts = [
      `>${t("processDone")}</h1>`,
      t("paidDone"),
      t("waitForVisit"),
      "Dr. Bilal",
      "The call opens at",
    ];
    const places = parts.map((part) => html.indexOf(part));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(html).toContain('href="/appointments"');
    expect(html).not.toContain(t("payNow"));
  });

  it("leads to the files from earlier visits, and says how the doctor gets everything", async () => {
    for (const locale of LOCALES) {
      const say = translator(locale);
      const html = await page(paid, locale);
      expect(html).toContain('href="/records#files"');
      expect(html).toContain(say("filesLink"));
      expect(html).toContain(say("howKeptLink"));
    }
  });

  it("shows the button of the call before it opens, switched off", async () => {
    const html = await page(paid);
    expect(html).toMatch(new RegExp(`<button[^>]* disabled=""[^>]*>.*?${t("join")}<`));
  });

  it("offers the call once it is open, instead of waiting", async () => {
    const html = await page({ ...paid, canJoin: true, opensAt: null });
    expect(html).toContain('href="/appointments/visit/call"');
    expect(html).not.toContain(t("waitForVisit"));
  });

  it("tells nobody to wait for a visit that is not coming", async () => {
    for (const status of ["cancelled", "missed", "completed", "confirmed"] as const) {
      const html = await page({ ...paid, status, opensAt: null });
      expect(html, status).not.toContain(t("waitForVisit"));
      expect(html, status).not.toContain(t("processDone"));
    }
  });
});

describe("a visit that is not described yet", () => {
  it("can be paid, and still asks for the symptoms, before and after", async () => {
    const open = { submissionId: null, canAddReport: true };
    const before = await page({ ...unpaid, ...open });
    expect(before).toContain(t("payNow"));
    expect(before).toContain('href="/intake?appointment=visit"');
    const after = await page({ ...paid, ...open });
    expect(after).toContain('href="/intake?appointment=visit"');
    expect(after).not.toContain(t("processDone"));
  });
});

describe("how long the time is kept for a visit that is not paid", () => {
  const keep = (locale: Locale, time: string) =>
    translator(locale)("payBy").replace("{time}", time);

  it("is said beside the button, on the pay page and before the answers are sent", async () => {
    for (const visit of [unpaid, { ...unpaid, submissionId: null, canAddReport: true }]) {
      const html = await page(visit);
      expect(html).toContain(keep("en", "3:45 pm"));
      expect(html).not.toContain(t("payLate"));
      expect(html).toContain(t("payNow"));
    }
  });

  it("has the button where the links to pay lead, below what is asked first", async () => {
    const html = await page({ ...unpaid, submissionId: null, canAddReport: true });
    expect(html.indexOf(t("payNow"))).toBeGreaterThan(html.indexOf('id="pay"'));
    expect(html).toContain('id="pay"');
  });

  it("becomes a warning that others can book it, and the button stays", async () => {
    for (const visit of [lapsed, { ...lapsed, submissionId: null, canAddReport: true }]) {
      const html = await page(visit);
      expect(html).toContain(t("payLate"));
      expect(html).not.toContain("3:45 pm");
      expect(html).toContain(t("payNow"));
    }
  });

  it("is not mentioned once it is paid", async () => {
    const html = await page(paid);
    expect(html).not.toContain(t("payLate"));
    expect(html).not.toContain("3:45 pm");
  });

  it("is there in every language, each with its own words", async () => {
    const said = new Set<string>();
    for (const locale of LOCALES) {
      const say = translator(locale);
      expect(say("payBy")).toContain("{time}");
      expect(await page(unpaid, locale)).not.toContain("{time}");
      expect(await page(lapsed, locale)).toContain(say("payLate"));
      expect(await page(over, locale)).toContain(say("err_call_over"));
      said.add(say("payBy")).add(say("payLate"));
    }
    expect(said.size).toBe(LOCALES.length * 2);
  });
});

describe("a visit that nobody paid and whose time is over", () => {
  it("says so, takes no payment and does not call the process completed", async () => {
    for (const visit of [over, { ...over, submissionId: null }]) {
      const html = await page(visit);
      expect(html).toContain(t("err_call_over"));
      for (const wrong of ["payNow", "payTitle", "processDone", "paidDone"] as const) {
        expect(html, wrong).not.toContain(t(wrong));
      }
    }
  });
});

describe("the payment texts", () => {
  it("are there in every language, each with its own words", async () => {
    const titles = new Set<string>();
    for (const locale of LOCALES) {
      const say = translator(locale);
      expect(await page(unpaid, locale)).toContain(`>${say("payTitle")}</h1>`);
      const done = await page(paid, locale);
      expect(done).toContain(`>${say("processDone")}</h1>`);
      expect(done).toContain(say("waitForVisit"));
      titles.add(say("payTitle"));
    }
    expect(titles.size).toBe(LOCALES.length);
  });
});

describe("a visit without a fee", () => {
  it("goes on to the appointments, as before", async () => {
    const free = { ...paid, hasFee: false };
    await expect(page(free, "en", true)).rejects.toThrow(
      "redirect /appointments?sent=visit",
    );
    await expect(page(free)).rejects.toThrow("redirect /appointments");
  });
});
