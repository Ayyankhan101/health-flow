/** One saved report opens with the patient's password, every time it is opened. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { auditEvent, reportVersion } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { grantConsent } from "../consent";
import { startIntake } from "../intake";
import { wholeRecord } from "../records";
import { openReport, saveApproved } from "../report-page";
import { aPatient, aSubmittedReport, PASSWORD } from "./fixtures";

const HOUR = 60 * 60 * 1000;
/** A warning ends the questions, so the draft is ready to be approved at once. */
const WARNED = "I have severe chest pain since this morning.";

const history = async () => ({
  events: (await db.select().from(auditEvent)).map((event) => event.action),
  versions: await db.$count(reportVersion),
});
const open = (patientId: string, id: string, key: { password?: string; pass?: string }) =>
  openReport(patientId, id, key, { locale: "en" });

let patientId: string;
let id: string;
beforeEach(async () => {
  await resetDatabase();
  patientId = await aPatient();
  id = await aSubmittedReport(patientId);
});

/** Passes that must not open the report, each wrong in one way. */
async function wrongPasses() {
  const other = await aPatient();
  const theirs = await open(other, await aSubmittedReport(other), { password: PASSWORD });
  const second = await aSubmittedReport(patientId);
  const ofSecond = await open(patientId, second, { password: PASSWORD });
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() - 13 * HOUR });
  const old = await open(patientId, id, { password: PASSWORD });
  vi.useRealTimers();
  return {
    "of another patient": theirs.pass,
    "of another report": ofSecond.pass,
    "that is too old": old.pass,
    "that is made up": "made up",
    "that is empty": "",
  };
}

describe("opening one report", () => {
  it("takes the password, gives the report and records the reading", async () => {
    const before = await history();
    const { view } = await open(patientId, id, { password: PASSWORD });
    expect(JSON.stringify(view.content)).toContain("cough");
    expect((await history()).events).toEqual([...before.events, "report.viewed"]);
  });

  it("reads and records nothing with a wrong password or none", async () => {
    const before = await history();
    await expect(open(patientId, id, { password: "a wrong one" })).rejects.toMatchObject({
      code: "wrong_password",
    });
    await expect(open(patientId, id, {})).rejects.toMatchObject({
      code: "password_needed",
    });
    expect(await history()).toEqual(before);
  });

  it("stays open with the pass it gave, and with no other", async () => {
    const { pass } = await open(patientId, id, { password: PASSWORD });
    expect((await open(patientId, id, { pass })).view.submissionId).toBe(id);
    const wrong = await wrongPasses();
    const before = await history();
    for (const [name, value] of Object.entries(wrong)) {
      await expect(open(patientId, id, { pass: value }), name).rejects.toMatchObject({
        code: "password_needed",
      });
    }
    expect(await history()).toEqual(before);
  });

  it("is refused for another patient's report, and for one that is not saved yet", async () => {
    const other = await aPatient();
    const { submissionId } = await startIntake(patientId, {
      description: WARNED,
      locale: "en",
    });
    for (const [who, report] of [
      [other, id],
      [patientId, submissionId],
    ] as const) {
      await expect(open(who, report, { password: PASSWORD })).rejects.toMatchObject({
        code: "not_found",
      });
    }
  });

  it("counts wrong passwords together with the health record", async () => {
    for (let i = 0; i < 5; i += 1) {
      await expect(open(patientId, id, { password: `guess ${i}` })).rejects.toThrow();
      await expect(wholeRecord(patientId, `guess ${i}`)).rejects.toThrow();
    }
    await expect(open(patientId, id, { password: PASSWORD })).rejects.toMatchObject({
      code: "rate_limited_later",
    });
  });
});

describe("saving the summary", () => {
  it("takes the pass that came with the finished draft, and leaves the report open", async () => {
    await grantConsent(patientId, { locale: "en" });
    const { submissionId, pass: ofDraft } = await startIntake(patientId, {
      description: WARNED,
      locale: "en",
    });
    // The first answer gets lost on its way. Trying again must tell of the warning too.
    await saveApproved(patientId, submissionId, {}, ofDraft!);
    const { content, pass } = await saveApproved(patientId, submissionId, {}, ofDraft!);
    expect(content.redFlag?.severity).toBe("emergency");
    expect((await open(patientId, submissionId, { pass })).view.status).toBe("submitted");
  });

  it("gives no pass for a draft with questions left, and saves none without a pass", async () => {
    await grantConsent(patientId, { locale: "en" });
    const begun = await startIntake(patientId, { description: "I cough.", locale: "en" });
    expect(begun).toMatchObject({ status: "in_progress", pass: null });
    const ready = await startIntake(patientId, {
      description: WARNED,
      locale: "en",
      replaces: begun.submissionId,
    });
    await expect(
      saveApproved(patientId, ready.submissionId, {}, ""),
    ).rejects.toMatchObject({ code: "password_needed" });
  });

  it("is refused later without the password, before anything is written", async () => {
    const wrong = await wrongPasses();
    const before = await history();
    for (const [name, value] of Object.entries(wrong)) {
      await expect(
        saveApproved(patientId, id, { duration: "5 days" }, value),
        name,
      ).rejects.toMatchObject({ code: "password_needed" });
    }
    expect(await history()).toEqual(before);
  });

  it("takes a change from the page where the report is open", async () => {
    const { pass } = await open(patientId, id, { password: PASSWORD });
    const saved = await saveApproved(patientId, id, { duration: "5 days" }, pass);
    const { view } = await open(patientId, id, { pass: saved.pass });
    expect(view.content.items.find((item) => item.slot === "duration")?.value).toBe(
      "5 days",
    );
    // The page shows the saved lines before it has read the report again.
    expect(saved).toMatchObject({ version: view.version, content: view.content });
  });
});
