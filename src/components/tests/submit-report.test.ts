import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetHandedOver,
  handedOver,
  handOver,
  pageAfterSubmit,
  submitReport,
} from "../submit-report";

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
/** What the server answers to a save. */
const given = (redFlag: typeof chest | null) => ({
  version: 2,
  content: { redFlag },
  pass: "next",
});

afterEach(() => vi.unstubAllGlobals());

describe("saving the summary and sending it to the doctor", () => {
  it("saves it first, then gives it to the visit", async () => {
    const calls = server({ body: given(null) }, { body: {} });
    const result = await submitReport({
      submissionId: "s",
      pass: "now",
      edits: { duration: "Two days" },
      knownWarning: null,
      appointmentId: "v",
    });
    expect(result).toEqual({
      ok: true,
      refused: null,
      warned: false,
      ...given(null),
    });
    expect(calls).toEqual([
      { url: "/api/reports/s", body: { edits: { duration: "Two days" }, pass: "now" } },
      { url: "/api/appointments/v/attach", body: { submissionId: "s" } },
    ]);
  });

  it("only saves it when there is no visit", async () => {
    const calls = server({ body: given(null) });
    await submitReport({
      submissionId: "s",
      pass: "now",
      knownWarning: null,
      appointmentId: null,
    });
    expect(calls.map((call) => call.url)).toEqual(["/api/reports/s"]);
  });

  it("tells what was saved, and a new warning, before the visit is asked", async () => {
    const calls = server({ body: given(chest) }, { body: {} });
    const told: unknown[] = [];
    await submitReport({
      submissionId: "s",
      pass: "now",
      knownWarning: null,
      appointmentId: "v",
      onSaved: (saved, warned) => told.push([saved, warned, calls.length]),
    });
    expect(told).toEqual([[given(chest), true, 1]]);
  });

  it("sends nothing when it could not be saved", async () => {
    const calls = server({ status: 409, body: { error: "not_ready" } });
    expect(
      await submitReport({
        submissionId: "s",
        pass: "now",
        knownWarning: null,
        appointmentId: "v",
      }),
    ).toEqual({ ok: false, code: "not_ready" });
    expect(calls).toHaveLength(1);
  });

  it("tells a refusal to send, and a warning the patient has not seen, apart from success", async () => {
    server(
      { body: given(chest) },
      { status: 409, body: { error: "too_late_to_add_report" } },
    );
    expect(
      await submitReport({
        submissionId: "s",
        pass: "now",
        knownWarning: null,
        appointmentId: "v",
      }),
    ).toMatchObject({ ok: true, refused: "too_late_to_add_report", warned: true });
    // The one that was on the screen already is no news.
    server({ body: given(chest) }, { body: {} });
    expect(
      await submitReport({
        submissionId: "s",
        pass: "now",
        knownWarning: chest,
        appointmentId: "v",
      }),
    ).toMatchObject({ warned: false });
  });
});

describe("the summary that opens right after it is saved", () => {
  const saved = { pass: "p", redFlag: chest };
  afterEach(() => {
    forgetHandedOver();
    vi.useRealTimers();
  });

  it("opens without the password once, and only that one", () => {
    handOver("s", saved);
    expect(handedOver("other")).toBeNull();
    // Reading it changes nothing: the page can be drawn more than once.
    expect(handedOver("s")).toMatchObject(saved);
    expect(handedOver("s")).toMatchObject(saved);
    forgetHandedOver();
    expect(handedOver("s")).toBeNull();
  });

  it("does not wait for a patient who went somewhere else", () => {
    vi.useFakeTimers();
    handOver("s", saved);
    vi.advanceTimersByTime(61_000);
    expect(handedOver("s")).toBeNull();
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
