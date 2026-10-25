import { describe, expect, it } from "vitest";
import { findUnsafeContent, isSafePatientMessage } from "../index";

describe("output guardrail", () => {
  it("blocks a named diagnosis", () => {
    expect(findUnsafeContent("It looks like you have diabetes")?.kind).toBe("diagnosis");
  });

  it("blocks a named medicine and a dose instruction", () => {
    expect(findUnsafeContent("Take panadol twice a day")?.kind).toBe("drug");
    expect(findUnsafeContent("aap ko paracetamol lein")?.kind).toBe("drug");
  });

  it("blocks a diagnosis stated in Roman Urdu", () => {
    expect(isSafePatientMessage("aap ko typhoid hai")).toBe(false);
  });

  it("allows an ordinary follow-up question", () => {
    expect(isSafePatientMessage("When did this problem start?")).toBe(true);
    expect(isSafePatientMessage("Kya koi aur alamat bhi hain?")).toBe(true);
  });

  it("does not match inside a longer word", () => {
    expect(isSafePatientMessage("The pain is in my chest")).toBe(true);
    expect(isSafePatientMessage("strokeless")).toBe(true);
  });
});
