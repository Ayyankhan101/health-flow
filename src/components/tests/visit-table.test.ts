import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AppointmentStatus } from "@/db/schema";

vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));

async function table(status: AppointmentStatus) {
  const { default: VisitTable } = await import("../VisitTable");
  const rows = [
    {
      id: "visit",
      startsAt: new Date("2026-12-30T10:00:00.000Z"),
      durationMinutes: 30,
      status,
      patientId: "p",
      patientName: "Amina Khan",
      awaitsPayment: false,
      hasReport: false,
      redFlag: null,
      reviewed: false,
    },
  ];
  return renderToStaticMarkup(await VisitTable({ rows }));
}

describe("the doctor's list of visits", () => {
  it.each(["confirmed", "completed"] as const)("links to a %s visit", async (status) => {
    expect(await table(status)).toContain('href="/appointments/visit"');
  });

  it.each(["cancelled", "missed"] as const)(
    "has nothing to open on a %s visit",
    async (status) => {
      expect(await table(status)).not.toContain("/appointments/visit");
    },
  );
});
