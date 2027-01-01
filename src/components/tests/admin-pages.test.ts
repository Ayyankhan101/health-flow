import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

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

describe("the admin's appointments page", () => {
  const row = (id: string, canCancel: boolean) => ({
    id,
    startsAt: new Date("2026-12-30T10:00:00.000Z"),
    status: "confirmed",
    patientName: "Amina Khan",
    doctorName: "Dr Test",
    canCancel,
  });

  async function appointmentsPage(rows: ReturnType<typeof row>[]) {
    vi.doMock("@/lib/server/appointments", () => ({
      adminAppointments: async () => rows,
    }));
    vi.resetModules();
    const { default: Page } = await import("@/app/admin/appointments/page");
    return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
  }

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
