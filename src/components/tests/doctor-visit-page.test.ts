import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PatientFile } from "@/lib/server/files";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  notFound: () => {
    throw new Error("not found");
  },
  redirect: () => {
    throw new Error("redirect");
  },
}));

const NOW = new Date("2026-12-30T10:00:00.000Z");
const MINUTE = 60_000;

interface Visit {
  status?: string;
  inMinutes?: number;
  report?: { reviewed: boolean } | null;
  history?: boolean;
  knownConditions?: string | null;
  prescription?: { items: unknown[]; issuedAt: Date } | null;
  awaitsPayment?: boolean;
  /** Null while the patient's files are closed to this doctor. */
  files?: PatientFile[] | null;
}

/** The doctor's page for one visit, with every server read replaced. */
async function visitElement({
  status = "confirmed",
  inMinutes = 0,
  report = null,
  history = true,
  knownConditions = "",
  prescription = null,
  awaitsPayment = false,
  files = [],
}: Visit) {
  vi.resetModules();
  const row = {
    id: "visit",
    patientId: "patient",
    status,
    startsAt: new Date(NOW.getTime() + inMinutes * MINUTE),
    durationMinutes: 30,
    submissionId: report ? "submission" : null,
    paymentDue: awaitsPayment,
    paidAt: null,
  };
  vi.doMock("@/lib/server/session", () => ({
    requirePage: async () => ({ id: "doctor", role: "doctor" }),
  }));
  vi.doMock("@/lib/server/review", async () => {
    const { AppError } = await import("@/lib/server/errors");
    return {
      doctorsAppointment: async () => row,
      appointmentReport: async () => {
        if (!report) throw new AppError("no_report", 404);
        return report;
      },
      auditVisitRead: async () => {},
    };
  });
  vi.doMock("@/lib/server/records", () => ({
    canReadHistory: async () => true,
    hasHistory: async () => history,
    patientForDoctor: async () => ({
      fullName: "Amina Khan",
      dateOfBirth: null,
      gender: null,
      knownConditions,
    }),
  }));
  vi.doMock("@/lib/server/files", () => ({ filesForDoctor: async () => files }));
  vi.doMock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));
  vi.doMock("@/lib/server/consultation", () => ({
    latestNote: async () => null,
    latestPrescription: async () => prescription,
  }));
  vi.doMock("@/components/DoctorReport", () => ({ default: () => null }));
  // The question a button asks only shows once it is pressed, so show it in the markup.
  vi.doMock("@/components/ActionButton", () => ({
    default: ({ url, ask }: { url: string; ask?: string }) =>
      createElement("button", { "data-url": url, "data-ask": ask }),
  }));
  if (awaitsPayment) vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const { default: Page } = await import("@/app/appointments/[id]/page");
  return Page({
    params: Promise.resolve({ id: "visit" }),
    searchParams: Promise.resolve({}),
  });
}

const visitPage = async (visit: Visit) => renderToStaticMarkup(await visitElement(visit));

/** The question a button asks before it acts, found by where it posts. */
async function asks(visit: Visit, endsWith: string) {
  const html = await visitPage(visit);
  const buttons = html.match(/<button[^>]*data-url="[^"]*"[^>]*>/g) ?? [];
  return buttons
    .filter((tag) => new RegExp(`data-url="[^"]*${endsWith}"`).test(tag))
    .map((tag) => /data-ask="([^"]*)"/.exec(tag)?.[1]);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.doUnmock("@/lib/server/session");
});

describe("the doctor's page for a visit: writing the notes", () => {
  it("shows one line instead of the form until ten minutes before the visit", async () => {
    const html = await visitPage({ inMinutes: 3 * 24 * 60 });
    expect(html).toContain("You can write notes and complete the visit from");
    expect(html).toContain("(PKT)");
    expect(html).not.toContain("Complete the consultation");
    expect(html).not.toContain("Consultation notes");
  });

  it("shows the form from ten minutes before", async () => {
    expect(await visitPage({ inMinutes: 11 })).toContain(
      "You can write notes and complete the visit from",
    );
    const html = await visitPage({ inMinutes: 10 });
    expect(html).not.toContain("You can write notes and complete the visit from");
    expect(html).toContain("Complete the consultation");
  });

  it("keeps the correction forms of a completed visit", async () => {
    const html = await visitPage({ status: "completed", inMinutes: 3 * 24 * 60 });
    expect(html).not.toContain("You can write notes and complete the visit from");
    expect(html).toContain("Save corrected notes");
  });
});

describe("the doctor's page for a visit: known conditions", () => {
  const CLOSED = "Shown only until the appointment ends.";

  it("shows them, or that none were given, while the visit is open", async () => {
    const html = await visitPage({ knownConditions: "Asthma" });
    expect(html).toContain("Asthma");
    expect(html).not.toContain(CLOSED);
    expect(await visitPage({ knownConditions: "" })).not.toContain(CLOSED);
  });

  it("says why they are gone once it has ended, not that none were given", async () => {
    const html = await visitPage({ status: "completed", knownConditions: null });
    expect(html).toMatch(new RegExp(`Known conditions</dt><dd[^>]*>${CLOSED}`));
  });
});

describe("the doctor's page for a visit: files from earlier visits", () => {
  const CLOSED = "Shown only while this appointment is open and the patient allows it.";
  const COPY = "Copy what you need into your notes";
  const files = [
    {
      id: "f1",
      name: "نسخہ.pdf",
      contentType: "application/pdf",
      sizeBytes: 9,
      uploadedAt: new Date("2026-12-29T07:30:00.000Z"),
    },
  ];

  it("links each to a page of its own, with the day it was added", async () => {
    const html = await visitPage({ files });
    const link = /<a[^>]*href="\/api\/appointments\/visit\/files\/f1"[^>]*>.*?<\/a>/.exec(
      html,
    );
    expect(link?.[0]).toContain('target="_blank"');
    expect(link?.[0]).toContain("<bdi>نسخہ.pdf</bdi>");
    expect(html).toContain("29 Dec 2026, 12:30");
  });

  it("says when the patient has added none", async () => {
    const html = await visitPage({});
    expect(html).toContain("Files from earlier visits");
    expect(html).toContain("The patient has not added any.");
  });

  it("says why they are closed, not that there are none", async () => {
    const html = await visitPage({ status: "completed", files: null });
    expect(html).toMatch(new RegExp(`Files from earlier visits</h2><p[^>]*>${CLOSED}`));
    expect(html).not.toContain("The patient has not added any.");
  });

  it("reminds the doctor of them before the visit is completed", async () => {
    const html = await visitPage({ files });
    expect(html).toContain(COPY);
    expect(html).toContain("at the latest 30 minutes after its time");
    expect(await visitPage({})).not.toContain(COPY);
    expect(await visitPage({ files, inMinutes: 60 })).not.toContain(COPY);
    expect(await visitPage({ files, status: "completed" })).not.toContain(COPY);
  });
});

describe("the doctor's page for a visit: the call", () => {
  it("names the opening time days ahead, with no way in", async () => {
    const html = await visitPage({ inMinutes: 3 * 24 * 60 });
    expect(html).toContain("The call opens at");
    expect(html).not.toContain("/call");
  });

  it("asks for the review when the answers have not been reviewed", async () => {
    const html = await visitPage({ inMinutes: 5, report: { reviewed: false } });
    expect(html).toContain("Review the report to open the call.");
    expect(html).not.toContain('href="/appointments/visit/call"');
  });

  it("offers the call once the answers are reviewed", async () => {
    const html = await visitPage({ inMinutes: 5, report: { reviewed: true } });
    expect(html).toContain('href="/appointments/visit/call"');
  });
});

describe("the doctor's page for a visit: what a button asks", () => {
  it("says that a doctor's cancel takes the time out of the availability", async () => {
    expect(await asks({ inMinutes: 60 }, "/cancel")).toEqual([
      "Cancel this visit? Its time is taken out of your availability.",
    ]);
    // The same question on the page of a visit that waits for payment.
    expect(await asks({ inMinutes: 60, awaitsPayment: true }, "/cancel")).toEqual([
      "Cancel this visit? Its time is taken out of your availability.",
    ]);
  });

  it("warns that notes and a prescription cannot be written after a visit is marked missed", async () => {
    const [ask] = await asks({ inMinutes: -120 }, "/missed");
    expect(ask).toContain("Mark this visit as missed?");
    expect(ask).toContain("cannot be written");
  });
});

describe("the doctor's page for a visit that is not paid", () => {
  const SOON = "reach you as soon as they do";

  it("waits for the payment until the visit is over", async () => {
    for (const inMinutes of [60, -29]) {
      const visit = { inMinutes, awaitsPayment: true };
      expect(await visitPage(visit), String(inMinutes)).toContain(SOON);
      expect(await asks(visit, "/missed"), String(inMinutes)).toEqual([]);
    }
  });

  it("can only be closed after that, because it cannot be paid any more", async () => {
    const visit = { inMinutes: -30, awaitsPayment: true };
    const html = await visitPage(visit);
    expect(html).not.toContain(SOON);
    expect(html).toContain("The patient did not pay before this visit was over.");
    expect(await asks(visit, "/missed")).toHaveLength(1);
    expect(await asks(visit, "/cancel")).toHaveLength(1);
  });

  it("says so once it is cancelled, which is also where the notice leads", async () => {
    const visit = { status: "cancelled", inMinutes: 60, awaitsPayment: true };
    const html = await visitPage(visit);
    expect(html).toContain("Cancelled visit");
    expect(html).toContain("It was cancelled before the patient paid.");
    expect(html).not.toContain(SOON);
    expect(await asks(visit, "")).toEqual([]);
  });
});

describe("the doctor's page for a visit: the patient's history", () => {
  it("links to it when there is something in it", async () => {
    expect(await visitPage({ history: true })).toContain("Patient history");
  });

  it("does not link to an empty page", async () => {
    expect(await visitPage({ history: false })).not.toContain("Patient history");
  });
});
