import { describe, expect, it } from "vitest";
import { emergencyDialLinks } from "@/lib/emergency-numbers";

describe("emergencyDialLinks", () => {
  it("splits the numbers line into one dialable link per service", () => {
    expect(emergencyDialLinks("Rescue 1122 · Edhi 115")).toEqual([
      { label: "Rescue 1122", dial: "1122" },
      { label: "Edhi 115", dial: "115" },
    ]);
  });

  it("dials Western digits even when the label uses Eastern Arabic digits", () => {
    expect(emergencyDialLinks("ریسکیو ۱۱۲۲ · ایدھي ۱۱۵")).toEqual([
      { label: "ریسکیو ۱۱۲۲", dial: "1122" },
      { label: "ایدھي ۱۱۵", dial: "115" },
    ]);
  });

  it("skips a segment with no digits rather than offering a dead button", () => {
    expect(emergencyDialLinks("Call your doctor · Edhi 115")).toEqual([
      { label: "Edhi 115", dial: "115" },
    ]);
    expect(emergencyDialLinks("")).toEqual([]);
  });
});
