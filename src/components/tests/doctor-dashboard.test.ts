import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
}));

const UPLOAD =
  "Upload your registration certificate in your profile, so that we can check it.";
const NOW = new Date("2026-12-30T10:00:00.000Z");

async function dashboard(
  profile: { status: string; documents: unknown[] },
  next?: Record<string, unknown>,
) {
  vi.resetModules();
  vi.doMock("@/lib/server/session", () => ({
    requirePage: async () => ({ id: "doctor", role: "doctor" }),
  }));
  vi.doMock("@/lib/server/doctors", () => ({ getOwnDoctorProfile: async () => profile }));
  vi.doMock("@/lib/server/admin", () => ({ verificationReason: async () => null }));
  vi.doMock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));
  vi.doMock("@/lib/server/dashboard", () => ({
    doctorDashboard: async () => ({
      today: [],
      next: next ?? null,
      toReview: [],
      toClose: [],
      coming: 1,
      confirmed: 4,
      freeTimes: 2,
    }),
  }));
  vi.doMock("@/components/VisitTable", () => ({ default: () => null }));
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const { default: Page } = await import("@/app/dashboard/page");
  return renderToStaticMarkup(await Page());
}

afterEach(() => vi.useRealTimers());

describe("the dashboard of a doctor who is not approved", () => {
  it("asks for the registration certificate, with a link to the profile, when there is none", async () => {
    for (const status of ["pending", "rejected"]) {
      const html = await dashboard({ status, documents: [] });
      expect(html).toContain(UPLOAD);
      expect(html).toContain('href="/profile"');
    }
  });

  it("does not ask for what is already there", async () => {
    const html = await dashboard({ status: "pending", documents: [{ id: "f1" }] });
    expect(html).not.toContain(UPLOAD);
    expect(html).toContain("An administrator has to verify your documents");
  });
});

describe("the dashboard of an approved doctor", () => {
  const next = (inMinutes: number, extra: Record<string, unknown> = {}) => ({
    id: "visit",
    patientId: "patient",
    patientName: "Amina Khan",
    startsAt: new Date(NOW.getTime() + inMinutes * 60_000),
    durationMinutes: 30,
    status: "confirmed",
    awaitsPayment: false,
    hasReport: false,
    reviewed: false,
    ...extra,
  });
  const approved = { status: "approved", documents: [{ id: "f1" }] };

  it("counts every confirmed visit, which is what its link lists", async () => {
    const html = await dashboard(approved);
    expect(html).toContain("Confirmed appointments");
    expect(html).toMatch(/<strong>4<\/strong><span class="muted">Confirmed appointments/);
  });

  it("offers no call days ahead, and says when it opens", async () => {
    const html = await dashboard(approved, next(3 * 24 * 60));
    expect(html).toContain("The call opens at");
    expect(html).not.toContain("/call");
  });

  it("asks for the review where the call button would be", async () => {
    const html = await dashboard(approved, next(5, { hasReport: true, reviewed: false }));
    expect(html).toContain("Review the report to open the call.");
    expect(html).not.toContain("/call");
  });

  it("offers the call when it is open and nothing is left to review", async () => {
    const html = await dashboard(approved, next(5, { hasReport: true, reviewed: true }));
    expect(html).toContain('href="/appointments/visit/call"');
  });
});
