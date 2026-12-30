import { afterEach, describe, expect, it, vi } from "vitest";
import { pageAfterSubmit, submitReport } from "../submit-report";

/** Answers each request in turn and keeps what was sent. */
function server(...answers: { status?: number; body: unknown }[]) {
  const calls: { url: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    const { status = 200, body } = answers.shift()!;
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  return calls;
}

const chest = { ruleId: "chest", severity: "emergency" } as const;

afterEach(() => vi.unstubAllGlobals());

describe("saving the summary and sending it to the doctor", () => {
  it("saves it first, then gives it to the visit", async () => {
    const calls = server({ body: { redFlag: null } }, { body: {} });
    const result = await submitReport({
      submissionId: "s",
      edits: { duration: "Two days" },
      knownWarning: null,
      appointmentId: "v",
    });
    expect(result).toEqual({ ok: true, refused: null, warned: false });
    expect(calls).toEqual([
      { url: "/api/reports/s", body: { edits: { duration: "Two days" } } },
      { url: "/api/appointments/v/attach", body: { submissionId: "s" } },
    ]);
  });

  it("only saves it when there is no visit", async () => {
    const calls = server({ body: { redFlag: null } });
    await submitReport({ submissionId: "s", knownWarning: null, appointmentId: null });
    expect(calls.map((call) => call.url)).toEqual(["/api/reports/s"]);
  });

  it("sends nothing when it could not be saved", async () => {
    const calls = server({ status: 409, body: { error: "not_ready" } });
    expect(
      await submitReport({ submissionId: "s", knownWarning: null, appointmentId: "v" }),
    ).toEqual({ ok: false, code: "not_ready" });
    expect(calls).toHaveLength(1);
  });

  it("tells a refusal to send, and a warning the patient has not seen, apart from success", async () => {
    server(
      { body: { redFlag: chest } },
      { status: 409, body: { error: "too_late_to_add_report" } },
    );
    expect(
      await submitReport({ submissionId: "s", knownWarning: null, appointmentId: "v" }),
    ).toEqual({ ok: true, refused: "too_late_to_add_report", warned: true });
    // The one that was on the screen already is no news.
    server({ body: { redFlag: chest } }, { body: {} });
    expect(
      await submitReport({ submissionId: "s", knownWarning: chest, appointmentId: "v" }),
    ).toMatchObject({ warned: false });
  });
});

describe("the page after the summary is sent", () => {
  const done = { refused: null, warned: false };

  it("is the visit, which asks for payment when one is due", () => {
    expect(pageAfterSubmit("s", "v", done)).toBe("/appointments/v?sent=1");
  });

  it("is the saved summary when there is no visit, and no visit is suggested again", () => {
    expect(pageAfterSubmit("s", null, done)).toBe("/report/s?appointment=none");
    expect(pageAfterSubmit("s", null, { ...done, warned: true })).toBe(
      "/report/s?appointment=none",
    );
  });

  it("is the summary with the new warning on top, also when it was sent", () => {
    expect(pageAfterSubmit("s", "v", { ...done, warned: true })).toBe("/report/s");
  });

  it("is the summary with the reason when the visit did not take it", () => {
    expect(pageAfterSubmit("s", "v", { refused: "not_confirmed", warned: true })).toBe(
      "/report/s?appointment=v&refused=not_confirmed",
    );
  });
});
