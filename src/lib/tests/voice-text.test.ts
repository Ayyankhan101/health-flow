import { describe, expect, it } from "vitest";
import { withRecording } from "../voice-text";

describe("where a new recording goes in the box", () => {
  it("adds to what is there", () => {
    expect(withRecording("", "my head hurts")).toBe("my head hurts");
    expect(withRecording("my head hurts", "since Friday")).toBe(
      "my head hurts since Friday",
    );
  });

  it("takes the place of the last recording, and keeps what was typed around it", () => {
    expect(
      withRecording("Hello. a parson hurts, badly", "my person hurts", "a parson hurts"),
    ).toBe("Hello. my person hurts, badly");
    expect(withRecording("$& and pain", "$1 pain", "pain")).toBe("$& and $1 pain");
  });

  it("replaces the last one said when the same words are there twice", () => {
    expect(withRecording("pain pain", "no pain", "pain")).toBe("pain no pain");
  });
});
