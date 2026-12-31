import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDatabase } from "@/db/testing";
import { OPENING_QUESTION, SPECIALTY_QUESTIONS } from "@/packages/clinical-protocol";
import type { QuestionVoice } from "@/packages/speech";
import { grantConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { readAloud } from "../read-aloud";
import { aPatient, stopTheClock } from "./fixtures";

const DENTIST = SPECIALTY_QUESTIONS.find((set) => set.specialty === "Dentist")!.questions;

/** A voice that remembers what it was asked to say. Its own id keeps its clips apart. */
let voices = 0;
function aVoice(speak: QuestionVoice["speak"] = async () => new Uint8Array([7])) {
  return { id: `stub-${++voices}`, speak: vi.fn(speak) };
}

async function aDraft(locale = "en") {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, {
    description: "ZQWORD hurts",
    locale,
    specialty: "Dentist",
  });
  return { patientId, draft, question: draft.question!.id };
}

beforeEach(async () => {
  await resetDatabase();
});

describe("reading a question aloud", () => {
  it.each([
    ["en", "en"],
    ["ur", "ur"],
    // No voice reads Roman Urdu: the same question is spoken from its Urdu text.
    ["roman_ur", "ur"],
    ["ps", "ps"],
  ] as const)("speaks the question that is open, in %s", async (locale, written) => {
    const { patientId, draft, question } = await aDraft(locale);
    const voice = aVoice();
    const clip = await readAloud(
      patientId,
      { locale, draft: draft.submissionId, question },
      voice,
    );
    expect([...clip]).toEqual([7]);
    expect(voice.speak.mock.calls).toEqual([
      [{ text: DENTIST[0]!.text[written], locale }],
    ]);
  });

  it("speaks the opening question to a patient who has no draft yet", async () => {
    const voice = aVoice();
    await readAloud(await aPatient(), { locale: "roman_ur" }, voice);
    expect(voice.speak.mock.calls[0]![0].text).toBe(OPENING_QUESTION.ur);
  });

  it("refuses another patient's draft", async () => {
    const { draft, question } = await aDraft();
    const voice = aVoice();
    await expect(
      readAloud(
        await aPatient(),
        { locale: "en", draft: draft.submissionId, question },
        voice,
      ),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(voice.speak).not.toHaveBeenCalled();
  });

  it("does not speak another question than the one on the screen", async () => {
    const { patientId, draft, question } = await aDraft();
    await answerFollowUp(patientId, draft.submissionId, { skip: true });
    const voice = aVoice();
    const input = { locale: "en", draft: draft.submissionId, question };
    await expect(readAloud(patientId, input, voice)).rejects.toMatchObject({
      code: "stale_question",
    });
    expect(voice.speak).not.toHaveBeenCalled();
  });

  it("asks the voice service only once for the same words", async () => {
    const voice = aVoice();
    const hear = async (locale: string) => readAloud(await aPatient(), { locale }, voice);
    expect(await hear("ur")).toEqual(await hear("roman_ur"));
    expect(voice.speak).toHaveBeenCalledTimes(1);
    await hear("ps");
    expect(voice.speak).toHaveBeenCalledTimes(2);
  });

  it("asks it only once when patients want the same words at the same moment", async () => {
    const voice = aVoice(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return new Uint8Array([7]);
    });
    const patients = [await aPatient(), await aPatient(), await aPatient()];
    await Promise.all(patients.map((id) => readAloud(id, { locale: "en" }, voice)));
    expect(voice.speak).toHaveBeenCalledTimes(1);
  });

  it("does not keep a failure, and logs why without the patient's words", async () => {
    const { patientId, draft, question } = await aDraft();
    let broken = true;
    const voice = aVoice(async () => {
      if (broken) throw new Error("Azure voice failed (429)");
      return new Uint8Array([7]);
    });
    const hear = () =>
      readAloud(patientId, { locale: "en", draft: draft.submissionId, question }, voice);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(hear()).rejects.toMatchObject({
        code: "read_aloud_failed",
        status: 502,
      });
      const logged = log.mock.calls.flat().join(" ");
      expect(logged).toContain("Azure voice failed (429)");
      expect(logged).not.toContain("ZQWORD");
    } finally {
      log.mockRestore();
    }
    broken = false;
    expect([...(await hear())]).toEqual([7]);
  });

  it("says no when there is no voice service, or the language is unknown", async () => {
    const patientId = await aPatient();
    await expect(readAloud(patientId, { locale: "en" }, null)).rejects.toMatchObject({
      code: "read_aloud_failed",
    });
    await expect(readAloud(patientId, { locale: "xx" }, aVoice())).rejects.toMatchObject({
      code: "invalid_locale",
    });
  });

  it("stops one patient from asking without end", async () => {
    stopTheClock();
    const patientId = await aPatient();
    const voice = aVoice();
    const hear = () => readAloud(patientId, { locale: "en" }, voice);
    for (let count = 0; count < 60; count += 1) await hear();
    await expect(hear()).rejects.toMatchObject({
      code: "rate_limited_later",
      status: 429,
    });
    await expect(
      readAloud(await aPatient(), { locale: "en" }, voice),
    ).resolves.toBeTruthy();
  });
});
