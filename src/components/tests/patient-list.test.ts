/** The patient's appointments page: what each card says about the payment and the call. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { PatientAppointment } from "@/lib/server/appointments";
import { LOCALES, type Locale } from "@/packages/clinical-protocol";

const state = vi.hoisted(() => ({ rows: [] as unknown[], locale: "en" as string }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/server/session", () => ({
  requirePage: async () => ({ id: "patient", role: "patient" }),
}));
vi.mock("@/lib/server/appointments", () => ({
  patientAppointments: async () => state.rows,
}));
vi.mock("@/lib/server/locale", () => ({ getLocale: async () => state.locale }));
vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));

const { default: Appointments } = await import("@/app/appointments/page");

const t = translator("en");

/** Booked, answers sent and paid; the call opens later. */
const paid: PatientAppointment = {
  id: "visit",
  startsAt: new Date("2027-01-08T06:00:00.000Z"),
  durationMinutes: 20,
  status: "confirmed",
  submissionId: "submission",
  reviewed: false,
  canAddReport: false,
  canJoin: false,
  opensAt: new Date("2027-01-08T05:50:00.000Z"),
  canMove: true,
  canCancel: true,
  paid: true,
  awaitsPayment: false,
  canPay: false,
  payBy: null,
  lapsed: false,
  doctorId: "doctor",
  doctorName: "Dr. Bilal",
  specialty: "Dermatologist",
};

async function list(row: PatientAppointment, locale: Locale = "en") {
  state.rows = [row];
  state.locale = locale;
  // The page picks the list for the role; the list itself is awaited here, because
  // plain markup cannot wait for it.
  const chosen = await Appointments({ searchParams: Promise.resolve({}) });
  return renderToStaticMarkup(await chosen.type(chosen.props));
}

describe("the patient's list of appointments", () => {
  it("says that a visit is paid, in every language", async () => {
    const words = new Set<string>();
    for (const locale of LOCALES) {
      const word = translator(locale)("paid");
      expect(await list(paid, locale)).toContain(`>${word}</span>`);
      words.add(word);
    }
    expect(words.size).toBe(LOCALES.length);
  });

  it("does not call a visit paid that has no fee, or a fee nobody paid", async () => {
    const free = { ...paid, paid: false };
    expect(await list(free)).not.toContain(`>${t("paid")}</span>`);
    expect(await list({ ...free, awaitsPayment: true, canPay: true })).not.toContain(
      `>${t("paid")}</span>`,
    );
  });

  it("shows where the call will be, switched off, with the time it opens", async () => {
    const html = await list(paid);
    expect(html).toMatch(new RegExp(`<button[^>]* disabled=""[^>]*>.*?${t("join")}<`));
    expect(html).toContain("The call opens at");
    expect(html).not.toContain("/call");
  });

  it("leads to the files from earlier visits, while the visit is still to come", async () => {
    for (const locale of LOCALES) {
      const html = await list(paid, locale);
      expect(html).toContain('href="/records#files"');
      expect(html).toContain(translator(locale)("filesLink"));
    }
    for (const status of ["completed", "cancelled", "missed"] as const) {
      expect(await list({ ...paid, status }), status).not.toContain("#files");
    }
  });

  it("offers the call itself once it is open", async () => {
    const html = await list({ ...paid, canJoin: true, opensAt: null });
    expect(html).toContain('href="/appointments/visit/call"');
    expect(html).not.toContain("disabled");
  });
});
