import { describe, expect, it } from "vitest";
import { STT_LANGUAGE_CODE } from "../index";

describe("locale mapping", () => {
  it("maps every locale to a transcription language code", () => {
    expect(STT_LANGUAGE_CODE).toEqual({ en: "eng", ur: "urd", roman_ur: "urd", ps: "pus" });
  });
});
