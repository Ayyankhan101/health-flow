import { describe, expect, it } from "vitest";
import { safeNext, signInPath } from "../next-path";

describe("the page to return to after signing in", () => {
  it.each([
    "/doctors/0f8fad5b-d9cb-469f-a165-70867728950e",
    "/appointments",
    "/appointments?status=confirmed&day=2026-12-30",
    "/records#visit",
    "/",
  ])("accepts %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  // Each of these would send a person who just typed their password to another site.
  it.each([
    "//evil.example",
    "//evil.example/doctors",
    "/\\evil.example",
    "/\\/evil.example",
    "https://evil.example",
    "http://evil.example/doctors",
    "javascript:alert(1)",
    "data:text/html,hi",
    "evil.example",
    "doctors",
    "",
    " /doctors",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\n/evil.example",
    "/doctors\u0000",
    "/doctors\u007f",
    "/" + "a".repeat(600),
  ])("refuses %j", (path) => {
    expect(safeNext(path)).toBeNull();
  });

  it("refuses what is not a single text, as when the address repeats the name", () => {
    expect(safeNext(undefined)).toBeNull();
    expect(safeNext(["/doctors", "/records"])).toBeNull();
    expect(safeNext(42)).toBeNull();
    expect(safeNext(null)).toBeNull();
  });

  it("writes the sign-in address with the page kept, or without it when it is not safe", () => {
    expect(signInPath("/appointments/abc")).toBe("/signin?next=%2Fappointments%2Fabc");
    expect(signInPath("//evil.example")).toBe("/signin");
    expect(signInPath()).toBe("/signin");
    expect(signInPath("/doctors", "/register")).toBe("/register?next=%2Fdoctors");
  });
});
