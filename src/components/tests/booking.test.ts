import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import type { DoctorCard as Doctor } from "@/lib/server/doctors";
import { ConfirmBooking } from "../BookVisit";
import DoctorCard from "../DoctorCard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));

const LOCALES = ["en", "ur", "roman_ur", "ps"] as const;

const doctor = (nextSlot: Date | null): Doctor => ({
  id: "0f8fad5b-d9cb-469f-a165-70867728950e",
  name: "Dr Bilal",
  specialty: "General Physician",
  city: "Peshawar",
  gender: "male",
  qualifications: "MBBS",
  registrationNumber: "PMDC-1",
  languages: "Urdu",
  yearsExperience: 5,
  nextSlot,
});

describe("the offer to book on a doctor's card", () => {
  it.each(LOCALES)("gives no button when there are no free times (%s)", (locale) => {
    const html = renderToStaticMarkup(
      createElement(DoctorCard, { doctor: doctor(null), locale }),
    );
    const t = translator(locale);
    expect(html).not.toContain(`>${t("bookVisit")}<`);
    expect(html).toContain(t("noOpenTimes"));
  });

  it("offers it when there is a free time", () => {
    const html = renderToStaticMarkup(
      createElement(DoctorCard, {
        doctor: doctor(new Date(Date.now() + 86_400_000)),
        locale: "en",
      }),
    );
    expect(html).toContain(">Book a visit<");
  });
});

describe("the offer to book on a doctor's own page", () => {
  async function page(nextSlot: Date | null) {
    vi.resetModules();
    vi.doMock("@/lib/server/doctors", () => ({
      getDoctor: async () => doctor(nextSlot),
    }));
    vi.doMock("@/lib/server/locale", () => ({ getLocale: async () => "en" }));
    const { default: Page } = await import("@/app/doctors/[id]/page");
    return renderToStaticMarkup(
      await Page({
        params: Promise.resolve({ id: "0f8fad5b-d9cb-469f-a165-70867728950e" }),
      }),
    );
  }

  it("gives no button when there are no free times", async () => {
    const html = await page(null);
    expect(html).not.toContain(">Book a visit<");
    expect(html).toContain("No open times");
  });

  it("offers it when there is a free time", async () => {
    expect(await page(new Date(Date.now() + 86_400_000))).toContain(">Book a visit<");
  });
});

describe("the end of the time picker", () => {
  const area = (
    signedInAs: "patient" | "doctor" | "admin" | null,
    locale = "en" as const,
  ) =>
    renderToStaticMarkup(
      createElement(ConfirmBooking, {
        signedInAs,
        doctorId: "doc",
        locale,
        ready: true,
        busy: false,
        moving: false,
        onConfirm: () => {},
      }),
    );

  it("sends a stranger to sign in, and back to this doctor afterwards", () => {
    const html = area(null);
    expect(html).toContain('href="/signin?next=%2Fdoctors%2Fdoc"');
    expect(html).toContain("Sign in to book");
  });

  it.each(["doctor", "admin"] as const)(
    "says that only patients can book, to a %s",
    (role) => {
      const html = area(role);
      expect(html).toContain("Only patients can book a visit.");
      expect(html).toMatch(/<button[^>]*disabled/);
    },
  );

  it("lets a patient confirm, with no reason to give", () => {
    const html = area("patient");
    expect(html).not.toContain("Only patients");
    expect(html).not.toMatch(/<button[^>]*disabled/);
  });

  it.each(LOCALES)("has the sentence in every language (%s)", (locale) => {
    expect(area("doctor", locale as "en")).toContain(
      translator(locale)("onlyPatientsBook"),
    );
  });
});
