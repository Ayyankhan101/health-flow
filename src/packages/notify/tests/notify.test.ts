import { describe, expect, it } from "vitest";
import { FakeNotifier, createNotifier } from "../index";

describe("notify", () => {
  it("creates the fake provider by default and records the code", async () => {
    const notifier = createNotifier({} as NodeJS.ProcessEnv);
    expect(notifier).toBeInstanceOf(FakeNotifier);

    await notifier.sendVerificationCode({ to: "sara@example.test", code: "123456" });
    expect((notifier as FakeNotifier).lastCodeFor("sara@example.test")).toBe("123456");
    expect((notifier as FakeNotifier).lastCodeFor("other@example.test")).toBeUndefined();
  });

  it("refuses an unknown provider instead of silently sending nothing", () => {
    expect(() => createNotifier({ NOTIFY_PROVIDER: "smtp" } as unknown as NodeJS.ProcessEnv)).toThrow(
      /not a supported provider/,
    );
  });
});
