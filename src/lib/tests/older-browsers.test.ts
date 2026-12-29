import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Every page loads the question lists, so one missing method there leaves an older
// phone with a site that does not work at all. Next.js adds neither of these two.
const MISSING = ["replaceAll", "matchAll"] as const;
const native = MISSING.map(
  (name) => [name, Object.getOwnPropertyDescriptor(String.prototype, name)!] as const,
);

beforeEach(() => {
  vi.resetModules();
  for (const name of MISSING) Reflect.deleteProperty(String.prototype, name);
});

afterEach(() => {
  for (const [name, method] of native) {
    Object.defineProperty(String.prototype, name, method);
  }
});

it("loads the questions on a phone without the newer text methods", async () => {
  const { intakeTemplateFor } = await import("@/packages/clinical-protocol");
  expect(intakeTemplateFor("General Physician").id).toBe("intake.general_physician");
});

it("shows a summary on a phone without the newer text methods", async () => {
  const { draftBlocks } = await import("../draft-blocks");
  const blocks = draftBlocks(
    {
      templateId: "intake",
      locale: "en",
      bankVersion: "test",
      redFlag: null,
      originalWords: ["Coughing, a cough for two days"],
      items: [
        {
          slot: "chief_complaint",
          value: "Cough",
          quote: "cough",
          status: "provided",
          verified: true,
          by: "ai",
        },
      ],
    },
    "en",
  );
  expect(blocks.words).toEqual([
    [
      { text: "Coughing, a ", used: false },
      { text: "cough", used: true },
      { text: " for two days", used: false },
    ],
  ]);
});
