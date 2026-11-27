import { describe, expect, it } from "vitest";
import { dialHref } from "@/lib/tel";

describe("dialHref", () => {
  it("makes a tel: link from a number as people write it", () => {
    expect(dialHref("0300 1234567")).toBe("tel:03001234567");
    expect(dialHref("021-111-222-333")).toBe("tel:021111222333");
    expect(dialHref("+92 21 3456 7890")).toBe("tel:+922134567890");
  });

  it("returns null for nothing dialable, so no dead button is shown", () => {
    expect(dialHref(null)).toBeNull();
    expect(dialHref("")).toBeNull();
    expect(dialHref("call us")).toBeNull();
    expect(dialHref("12")).toBeNull();
  });
});
