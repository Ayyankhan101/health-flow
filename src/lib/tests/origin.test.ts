import { describe, expect, it } from "vitest";
import { allowedOrigins, canonicalOrigin, originAllowed } from "../origin";

describe("allowedOrigins", () => {
  it("reads a single address", () => {
    expect(allowedOrigins("https://clinic.example")).toEqual(["https://clinic.example"]);
  });

  it("reads a comma-separated list, trimmed and normalised", () => {
    expect(
      allowedOrigins(" https://a.ts.net/ , http://100.94.197.13:3055/path "),
    ).toEqual(["https://a.ts.net", "http://100.94.197.13:3055"]);
  });

  it("skips entries that are not addresses", () => {
    expect(allowedOrigins("not a url,https://ok.example,")).toEqual([
      "https://ok.example",
    ]);
  });

  it("is empty when unset", () => {
    expect(allowedOrigins(undefined)).toEqual([]);
    expect(allowedOrigins("")).toEqual([]);
  });
});

describe("canonicalOrigin", () => {
  it("is the first address, the one links are built from", () => {
    expect(
      canonicalOrigin("https://a.ts.net,http://100.94.197.13:3055", "http://x"),
    ).toBe("https://a.ts.net");
  });

  it("falls back when nothing usable is configured", () => {
    expect(canonicalOrigin(undefined, "http://127.0.0.1:3000")).toBe(
      "http://127.0.0.1:3000",
    );
    expect(canonicalOrigin("garbage", "http://127.0.0.1:3000")).toBe(
      "http://127.0.0.1:3000",
    );
  });

  it("skips an address that has no http or https in front", () => {
    // "clinic.example:3055" is a valid URL with the scheme "clinic.example:" and the origin "null".
    expect(allowedOrigins("clinic.example:3055,file:///x")).toEqual([]);
    expect(
      canonicalOrigin("clinic.example:3055,https://clinic.example", "http://x"),
    ).toBe("https://clinic.example");
    expect(originAllowed("file:///y", "localhost:3055")).toBe(false);
  });
});

describe("originAllowed", () => {
  const configured = "https://a.ts.net,http://100.94.197.13:3055";

  it("accepts any configured address, whatever the path", () => {
    expect(originAllowed("https://a.ts.net", configured)).toBe(true);
    expect(originAllowed("http://100.94.197.13:3055", configured)).toBe(true);
  });

  it("rejects every other origin, including a different port or scheme", () => {
    expect(originAllowed("https://evil.example", configured)).toBe(false);
    expect(originAllowed("http://a.ts.net", configured)).toBe(false);
    expect(originAllowed("http://100.94.197.13:3056", configured)).toBe(false);
  });

  it("rejects an origin that is not a valid address", () => {
    expect(originAllowed("null", configured)).toBe(false);
    expect(originAllowed("", configured)).toBe(false);
  });
});
