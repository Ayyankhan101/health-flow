import { describe, expect, it } from "vitest";
import {
  filterKeyFor,
  groupFor,
  initialsOf,
  matchesQuery,
  statusMeta,
  type ListRow,
} from "../appointment-list";

const row = (patch: Partial<ListRow> = {}): ListRow => ({
  appointmentId: "a1",
  patientName: "Ayesha",
  status: "completed",
  redFlagRuleId: null,
  reportStatus: "ready",
  reportId: "r1",
  ...patch,
});

describe("statusMeta", () => {
  it("separates a report waiting for review from a reviewed one", () => {
    expect(statusMeta(row()).label).toBe("Report ready");
    expect(statusMeta(row({ reportStatus: "reviewed" })).label).toBe("Reviewed");
  });

  it("flags an escalated interview in red, whether by rule id or by status", () => {
    expect(statusMeta(row({ redFlagRuleId: "chest_pain" }))).toMatchObject({
      label: "Escalated",
      tone: "red",
    });
    expect(statusMeta(row({ status: "escalated", reportStatus: null })).label).toBe(
      "Escalated",
    );
  });

  it("names the in-flight states plainly", () => {
    expect(statusMeta(row({ status: "in_progress", reportStatus: null })).label).toBe(
      "In progress",
    );
    expect(statusMeta(row({ status: "invited", reportStatus: null })).label).toBe(
      "Link sent",
    );
    expect(statusMeta(row({ status: "abandoned", reportStatus: "ready" })).label).toBe(
      "Stopped early",
    );
    expect(statusMeta(row({ status: "no_interview", reportStatus: null })).label).toBe(
      "No interview",
    );
  });
});

describe("filterKeyFor", () => {
  it("puts every row in exactly one filter", () => {
    expect(filterKeyFor(row())).toBe("review");
    expect(filterKeyFor(row({ reportStatus: "reviewed" }))).toBe("reviewed");
    expect(filterKeyFor(row({ redFlagRuleId: "chest_pain" }))).toBe("escalated");
    expect(
      filterKeyFor(row({ status: "in_progress", reportStatus: null, reportId: null })),
    ).toBe("open");
    expect(
      filterKeyFor(row({ status: "invited", reportStatus: null, reportId: null })),
    ).toBe("open");
    expect(filterKeyFor(row({ status: "abandoned" }))).toBe("review");
  });
});

describe("groupFor", () => {
  // 25 Nov 12:00 in Karachi (07:00 UTC).
  const now = new Date("2026-11-25T07:00:00Z");

  it("calls the same Karachi day today, later days upcoming, earlier days earlier", () => {
    expect(groupFor("2026-11-25T03:00:00Z", now)).toBe("today"); // 08:00 PKT
    expect(groupFor("2026-11-25T18:30:00Z", now)).toBe("today"); // 23:30 PKT
    expect(groupFor("2026-11-25T19:30:00Z", now)).toBe("upcoming"); // 00:30 PKT on the 26th
    expect(groupFor("2026-12-30T09:00:00Z", now)).toBe("upcoming");
    expect(groupFor("2026-11-24T18:50:00Z", now)).toBe("earlier"); // 23:50 PKT on the 24th
    expect(groupFor("2026-10-01T09:00:00Z", now)).toBe("earlier");
  });
});

describe("initialsOf", () => {
  it("takes up to two capital letters", () => {
    expect(initialsOf("Ayesha")).toBe("A");
    expect(initialsOf("Mahnoor Khan")).toBe("MK");
    expect(initialsOf("  zayan  ")).toBe("Z");
    expect(initialsOf("")).toBe("?");
  });
});

describe("matchesQuery", () => {
  it("matches a name fragment ignoring case and surrounding space", () => {
    expect(matchesQuery(row({ patientName: "Mahnoor" }), " mah ")).toBe(true);
    expect(matchesQuery(row({ patientName: "Mahnoor" }), "noor")).toBe(true);
    expect(matchesQuery(row({ patientName: "Mahnoor" }), "zay")).toBe(false);
  });

  it("matches everything when the box is empty", () => {
    expect(matchesQuery(row(), "")).toBe(true);
    expect(matchesQuery(row(), "   ")).toBe(true);
  });
});
