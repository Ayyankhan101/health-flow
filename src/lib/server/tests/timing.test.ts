import { afterEach, describe, expect, it, vi } from "vitest";
import { createTimer } from "../timing";

describe("createTimer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("logs one structured line with each span and a total when TIMING_LOG=1", async () => {
    vi.stubEnv("TIMING_LOG", "1");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    const timer = createTimer("turn");
    const value = await timer.span("llm", async () => "ok");
    timer.mark("db");
    timer.flush({ questionId: "q1" });

    expect(value).toBe("ok");
    expect(info).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(info.mock.calls[0][0]));
    expect(line.timing).toBe("turn");
    expect(line.questionId).toBe("q1");
    expect(typeof line.spans.llm).toBe("number");
    expect(typeof line.spans.db).toBe("number");
    expect(typeof line.totalMs).toBe("number");
  });

  it("stays silent unless TIMING_LOG=1", async () => {
    vi.stubEnv("TIMING_LOG", "");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    const timer = createTimer("turn");
    await timer.span("llm", async () => 1);
    timer.flush();

    expect(info).not.toHaveBeenCalled();
  });

  it("records the span and rethrows when the wrapped call fails", async () => {
    vi.stubEnv("TIMING_LOG", "1");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    const timer = createTimer("turn");
    await expect(
      timer.span("llm", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    timer.flush();

    const line = JSON.parse(String(info.mock.calls[0][0]));
    expect(typeof line.spans.llm).toBe("number");
  });
});
