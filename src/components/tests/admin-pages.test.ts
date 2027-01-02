import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { noVisits, type Counts } from "@/lib/admin-overview";
import type { AdminOverview } from "@/lib/server/admin-dashboard";
import type { AuditLogState } from "@/lib/server/audit-check";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/lib/server/session", () => ({ requirePage: async () => ({ role: "admin" }) }));
vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));

const doctor = (documents: { id: string; filename: string }[], status = "pending") => ({
  id: "d1",
  name: "Dr Test",
  email: "dr@example.test",
  mobile: null,
  specialty: "General Physician",
  city: "Peshawar",
  qualifications: "MBBS",
  registrationNumber: "PMDC-1",
  languages: "Urdu",
  yearsExperience: 5,
  status,
  createdAt: new Date(),
  documents,
  seen: "token-1",
});

async function doctorsPage(rows: ReturnType<typeof doctor>[]) {
  vi.doMock("@/lib/server/admin", () => ({ listDoctorApplications: async () => rows }));
  vi.resetModules();
  const { default: Page } = await import("@/app/admin/doctors/page");
  return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
}

describe("the admin's doctors page", () => {
  it("cannot approve a doctor with no document, and says why", async () => {
    const html = await doctorsPage([doctor([])]);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Approve<\/button>/);
    expect(html).toContain("No document to check.");
  });

  it("offers Approve once there is a document", async () => {
    const html = await doctorsPage([doctor([{ id: "f1", filename: "certificate.pdf" }])]);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Approve<\/button>/);
    expect(html).not.toContain("No document to check.");
  });
});

describe("the admin's overview", () => {
  const day = (date: string, counts: Partial<Counts> = {}) => ({
    day: date,
    ...noVisits(),
    ...counts,
  });
  const quiet: AdminOverview = {
    today: { ...noVisits(), started: 0, toCome: 0, notClosed: 0, next: null },
    pending: { total: 0, ready: 0, since: null },
    notClosed: { total: 0, doctors: [], left: [] },
    visits: [day("2027-01-01")],
    before: noVisits(),
    newPatients: { now: 0, before: 0 },
    times: [],
    fields: [],
    week: {
      days: [{ day: "2027-01-03", booked: 0 }],
      openTimes: 0,
      unpaid: 0,
      doctors: 0,
      withoutTime: [],
    },
  };
  const busy: AdminOverview = {
    today: {
      completed: 2,
      confirmed: 6,
      cancelled: 1,
      missed: 0,
      started: 1,
      toCome: 3,
      notClosed: 2,
      next: new Date("2027-01-02T15:20:00+05:00"),
    },
    pending: { total: 2, ready: 1, since: new Date("2026-12-30T10:00:00+05:00") },
    notClosed: {
      total: 7,
      doctors: [
        { name: "Dr One", total: 4 },
        { name: "Dr Two", total: 1 },
        { name: "Dr Three", total: 1 },
        { name: "Dr Four", total: 1 },
      ],
      left: [],
    },
    visits: [
      day("2026-12-31", { completed: 5, confirmed: 2, cancelled: 1 }),
      day("2027-01-01", { completed: 1, missed: 1 }),
    ],
    before: { completed: 4, confirmed: 0, cancelled: 1, missed: 0 },
    newPatients: { now: 3, before: 5 },
    times: [
      { weekday: 4, hour: 10, total: 3 },
      { weekday: 4, hour: 11, total: 5 },
      { weekday: 5, hour: 14, total: 2 },
    ],
    fields: [
      { field: "General Physician", total: 8 },
      { field: "Dentist", total: 2 },
    ],
    week: {
      days: [
        { day: "2027-01-03", booked: 4 },
        { day: "2027-01-04", booked: 0 },
      ],
      openTimes: 30,
      unpaid: 0,
      doctors: 9,
      withoutTime: ["Dr Away"],
    },
  };

  const asked: number[] = [];
  const checkedAt = new Date("2027-01-01T07:00:00+05:00");
  async function overviewPage(
    overview: AdminOverview,
    days?: string,
    log: AuditLogState = { state: "fine", checkedAt },
  ) {
    vi.doMock("@/lib/server/audit-check", () => ({ auditLogState: async () => log }));
    vi.doMock("@/lib/server/admin", () => ({
      activityCounts: async () => ({
        patients: 121,
        deactivatedPatients: 2,
        today: 6,
        approvedDoctors: 20,
        pendingDoctors: overview.pending.total,
        confirmed: 58,
        completed: 317,
        cancelled: 13,
        missed: 0,
      }),
    }));
    vi.doMock("@/lib/server/admin-dashboard", () => ({
      adminOverview: async (range: number) => {
        asked.push(range);
        return overview;
      },
    }));
    vi.resetModules();
    const { default: Page } = await import("@/app/admin/page");
    return renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve(days ? { days } : {}) }),
    );
  }
  /** The words a reader sees, with one space between the pieces. */
  const words = (html: string) =>
    html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .replace(/ ([.,:])/g, "$1");

  it("starts with what the administrator has to do", async () => {
    const html = await overviewPage(busy);
    const text = words(html);
    expect(html).toMatch(/<h1[^>]*>1 doctor is ready to be checked<\/h1>/);
    expect(text).toContain("2 doctors waiting for verification");
    expect(text).toContain("1 sent their documents. The first came on 30 December.");
    // Exactly one link each, because the browser tests and people look for these.
    expect(html.match(/<a[^>]*href="\/admin\/doctors\?status=pending"/g)).toHaveLength(1);
  });

  it("does not ask the administrator for what only a doctor can do", async () => {
    const text = words(await overviewPage(busy));
    expect(text).toContain("7 past visits not closed");
    expect(text).toContain("Only the doctor can complete a visit or mark it as missed.");
    expect(text).toContain("Dr One (4), Dr Two (1), Dr Three (1) and 1 more");
    const calm = words(
      await overviewPage({ ...busy, pending: { total: 1, ready: 0, since: null } }),
    );
    expect(calm).toContain("Nothing needs you now");
    expect(calm).toContain("No documents sent yet, so there is nothing to check.");
  });

  it("asks the administrator for the visits of a doctor who can no longer close them", async () => {
    const gone = { ...busy.notClosed, left: [{ name: "Dr Gone", total: 2 }] };
    const noneReady = { total: 0, ready: 0, since: null };
    const html = await overviewPage({ ...busy, pending: noneReady, notClosed: gone });
    expect(html).toMatch(/<h1[^>]*>2 past visits need you<\/h1>/);
    const text = words(html);
    expect(text).toContain(
      "Dr Gone (2) can no longer close visits. Cancel these yourself.",
    );
    expect(text).toContain("Waiting on Dr One (4)");
    // Two kinds of work at once: the heading names both.
    expect(await overviewPage({ ...busy, notClosed: gone })).toMatch(
      /<h1[^>]*>1 doctor and 2 past visits need you<\/h1>/,
    );
    // Nobody else is waited for when all of them are the administrator's.
    const alone = words(
      await overviewPage({
        ...busy,
        pending: noneReady,
        notClosed: { total: 1, doctors: [], left: [{ name: "Dr Gone", total: 1 }] },
      }),
    );
    expect(alone).toContain("1 past visit needs you");
    expect(alone).toContain(
      "Dr Gone (1) can no longer close visits. Cancel this one yourself.",
    );
    expect(alone).not.toContain("Waiting on");
  });

  it.each<[AuditLogState, string]>([
    [{ state: "broken", checkedAt }, "Entries of the audit log were changed or removed"],
    [{ state: "open", checkedAt }, "The database does not protect the audit log"],
    [{ state: "late", checkedAt }, "The audit log was last checked on 1 January"],
    [{ state: "never" }, "The audit log has not been checked yet"],
  ])("says so when the audit log is not in order: %o", async (log, sentence) => {
    const text = words(await overviewPage(quiet, undefined, log));
    expect(text).toContain(sentence);
    expect(text).toContain("Tell the person who runs the server.");
    expect(text).toContain("The audit log needs a look");
    expect(text).not.toContain("Nothing needs you now");
    // Their own work comes first in the heading.
    expect(await overviewPage(busy, undefined, log)).toMatch(
      /<h1[^>]*>1 doctor is ready to be checked<\/h1>/,
    );
  });

  it("is calm when nothing has happened", async () => {
    const text = words(await overviewPage(quiet));
    expect(text).not.toContain("audit log");
    expect(text).toContain("Nothing needs you now");
    expect(text).toContain("No doctor is waiting for verification");
    expect(text).toContain("Every past visit is closed");
    expect(text).toContain("No visits in these 4 weeks.");
    expect(text).not.toMatch(/NaN|Infinity|undefined|null/);
  });

  it("says how today stands, and links to the same visits", async () => {
    const html = await overviewPage(busy);
    expect(words(html)).toContain("6 visits today");
    expect(words(html)).toContain(
      "2 completed, 1 started, 3 to come, 2 not closed, 1 cancelled. The next one is at 3:20 pm.",
    );
    expect(html).toMatch(/href="\/admin\/appointments\?day=\d{4}-\d\d-\d\d"/);
  });

  it("compares each number with the same length of time before", async () => {
    const text = words(await overviewPage(busy));
    expect(text).toContain("Visits 10 About 2.5 a week Up from 5");
    expect(text).toContain("Completed 60% 6 of 10 visits Down from 80%");
    expect(text).toContain("Cancelled or missed 20% 2 of 10 visits Same as before");
    expect(text).toContain("New patients 3 121 in all Down from 5");
  });

  it("never rounds a few visits down to none", async () => {
    const one = { ...busy, visits: [day("2027-01-01", { completed: 1 })] };
    expect(words(await overviewPage(one, "84"))).toContain("About 0.1 a week");
    const many = { ...busy, visits: [day("2027-01-01", { completed: 70 })] };
    expect(words(await overviewPage(many, "7"))).toContain("About 10 a day");
    expect(words(await overviewPage(quiet))).not.toContain("About 0");
  });

  it("says when a booked time is open to others, because it was not paid", async () => {
    const week = (unpaid: number) => ({ ...busy, week: { ...busy.week, unpaid } });
    expect(words(await overviewPage(week(0)))).not.toContain("not paid");
    expect(words(await overviewPage(week(1)))).toContain(
      "1 of these visits was not paid in time, so others can book its time too.",
    );
    expect(words(await overviewPage(week(2)))).toContain(
      "2 of these visits were not paid in time, so others can book their times too.",
    );
  });

  it("lets the table of busy times scroll when there are visits day and night", async () => {
    const times = [
      { weekday: 1, hour: 0, total: 1 },
      { weekday: 1, hour: 23, total: 1 },
    ];
    const html = await overviewPage({ ...busy, times });
    const table = html.match(
      /<div class="scroll"><table class="heat" style="min-width:(\d+)px">/,
    );
    expect(Number(table?.[1])).toBeGreaterThan(400);
    expect(html).toContain('<th scope="col">12 am</th>');
  });

  it("offers 7 days, 4 weeks and 12 weeks, and keeps to them", async () => {
    const html = await overviewPage(busy, "7");
    expect(html).toMatch(/<a[^>]*aria-current="true"[^>]*>7 days/);
    expect(html).toContain('href="/admin?days=84"');
    await overviewPage(busy, "9999");
    await overviewPage(busy);
    expect(asked.slice(-3)).toEqual([7, 28, 28]);
  });

  it("gives every chart in numbers too", async () => {
    const html = await overviewPage(busy);
    const text = words(html);
    // The busiest day is read out before anything is touched.
    expect(text).toContain("Thursday 31 December 8 visits");
    expect(html).toContain(
      'aria-valuetext="Thursday 31 December: 8 visits, 5 completed, 2 not closed, 1 cancelled"',
    );
    expect(text).toContain("Thursday 31 December 5 2 1 0 8");
    expect(text).toContain("The fullest time is Thursday, 10 am to 12 noon.");
    expect(html).toMatch(/<td data-level="4">8<\/td>/);
    expect(html).toContain('href="/admin/doctors?q=General%20Physician"');
    expect(text).toContain("4 visits are booked and 30 times are still open.");
    expect(text).toContain("1 of 9 doctors has no open time: Dr Away.");
    expect(html).toContain(
      'href="/admin/appointments?status=confirmed&amp;day=2027-01-03"',
    );
  });

  it("keeps the totals as links to their lists", async () => {
    const html = await overviewPage(busy);
    for (const [href, total] of [
      ["/admin/patients", 121],
      ["/admin/patients?account=deactivated", 2],
      ["/admin/doctors?status=approved", 20],
      ["/admin/appointments?status=completed", 317],
      ["/admin/appointments?status=missed", 0],
    ])
      expect(html).toContain(`href="${href}"><strong>${total}</strong>`);
  });
});

describe("the admin's appointments page", () => {
  const row = (id: string, canCancel: boolean) => ({
    id,
    startsAt: new Date("2026-12-30T10:00:00.000Z"),
    status: "confirmed",
    patientName: "Amina Khan",
    doctorName: "Dr Test",
    canCancel,
  });

  const filters: unknown[] = [];
  async function appointmentsPage(rows: ReturnType<typeof row>[], status?: string) {
    vi.doMock("@/lib/server/appointments", () => ({
      adminAppointments: async (filter: unknown) => {
        filters.push(filter);
        return rows;
      },
    }));
    vi.resetModules();
    const { default: Page } = await import("@/app/admin/appointments/page");
    return renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve({ status }) }),
    );
  }

  it("can show only the past visits that were not closed", async () => {
    const html = await appointmentsPage([row("a", false)], "not closed");
    expect(html).toContain('<option value="not closed" selected="">Not closed</option>');
    expect(filters.at(-1)).toMatchObject({ status: "not closed" });
  });

  it("names each filter on the screen, not only for a screen reader", async () => {
    const html = await appointmentsPage([row("a", true)]);
    expect(html).toMatch(/<label class="field">Day<input type="date"/);
    expect(html).toMatch(/<label class="field">Status<select name="status"/);
  });

  it("offers Cancel only where the server would take it", async () => {
    const html = await appointmentsPage([row("a", true), row("b", false)]);
    expect(html.match(/>Cancel<\/button>/g)).toHaveLength(1);
  });
});

describe("a list that stopped at its limit", () => {
  const NOTE = "Showing the first 200. Use the filter or the search to find others.";
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      ...doctor([{ id: `f${index}`, filename: "certificate.pdf" }]),
      id: `d${index}`,
    }));

  it("says so under the doctors", async () => {
    expect(await doctorsPage(many(200))).toContain(NOTE);
    expect(await doctorsPage(many(199))).not.toContain(NOTE);
  });

  it("says so under the appointments", async () => {
    const row = (id: number) => ({
      id: String(id),
      startsAt: new Date("2026-12-30T10:00:00.000Z"),
      status: "completed",
      patientName: "Amina Khan",
      doctorName: "Dr Test",
      canCancel: false,
    });
    const page = async (count: number) => {
      vi.doMock("@/lib/server/appointments", () => ({
        adminAppointments: async () => Array.from({ length: count }, (_, i) => row(i)),
      }));
      vi.resetModules();
      const { default: Page } = await import("@/app/admin/appointments/page");
      return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
    };
    expect(await page(200)).toContain(NOTE);
    expect(await page(5)).not.toContain(NOTE);
  });

  it("says so under the patients", async () => {
    const patient = (id: number) => ({
      id: String(id),
      name: "Amina Khan",
      email: "a•••@example.test",
      mobile: null,
      active: true,
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
    });
    const page = async (count: number) => {
      vi.doMock("@/lib/server/admin", () => ({
        listPatients: async () => Array.from({ length: count }, (_, i) => patient(i)),
        openSearch: () => "",
        sealSearch: () => "",
      }));
      vi.resetModules();
      const { default: Page } = await import("@/app/admin/patients/page");
      return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
    };
    expect(await page(200)).toContain(NOTE);
    expect(await page(5)).not.toContain(NOTE);
  });
});
