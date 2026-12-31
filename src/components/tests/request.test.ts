import { afterEach, describe, expect, it, vi } from "vitest";
import { send } from "../request";

function answerWith(error: string, status = 403) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ error }), { status })),
  );
}

function onPage(role: string | undefined) {
  const assign = vi.fn();
  vi.stubGlobal("window", { location: { assign } });
  vi.stubGlobal("document", { body: { dataset: role ? { role } : {} } });
  return assign;
}

afterEach(() => vi.unstubAllGlobals());

describe("a request that a suspended doctor makes from a page left open", () => {
  it("loads the dashboard, which explains why nothing works any more", async () => {
    answerWith("doctor_not_approved");
    const assign = onPage("doctor");
    expect(await send("/api/doctor/slots", {})).toEqual({
      ok: false,
      code: "doctor_not_approved",
    });
    expect(assign).toHaveBeenCalledWith("/dashboard");
  });

  it("leaves a patient alone: the doctor they chose is the one who is not available", async () => {
    answerWith("doctor_not_approved");
    const assign = onPage("patient");
    expect(await send("/api/appointments", {})).toMatchObject({
      code: "doctor_not_approved",
    });
    expect(assign).not.toHaveBeenCalled();
  });

  it("does not move a doctor for any other refusal", async () => {
    answerWith("slot_booked", 409);
    const assign = onPage("doctor");
    await send("/api/doctor/slots/1", undefined, "DELETE");
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("an answer that breaks off", () => {
  it("is a failure, so the page does not go on with half of it", async () => {
    vi.stubGlobal(
      "fetch",
      async () => new Response('{"content":{"redFl', { status: 200 }),
    );
    expect(await send("/api/reports/s", {})).toEqual({ ok: false, code: "server_error" });
  });
});
