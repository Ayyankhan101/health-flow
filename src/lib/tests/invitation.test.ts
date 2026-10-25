import { describe, expect, it } from "vitest";
import { extractInvitationToken } from "../invitation";

const TOKEN = "l8CFqurapJ2jDhCxbMwNYRni_KqFD3AzMrs7Tn8QLW4";

describe("extractInvitationToken", () => {
  it("returns a bare token unchanged", () => {
    expect(extractInvitationToken(TOKEN)).toBe(TOKEN);
  });

  it("extracts the token from a pasted full link", () => {
    expect(extractInvitationToken(`http://127.0.0.1:3055/i/${TOKEN}`)).toBe(TOKEN);
    expect(extractInvitationToken(`https://healthflow.example/i/${TOKEN}`)).toBe(TOKEN);
  });

  it("tolerates whitespace, trailing slashes and query strings", () => {
    expect(extractInvitationToken(`  ${TOKEN}  `)).toBe(TOKEN);
    expect(extractInvitationToken(`http://127.0.0.1:3055/i/${TOKEN}/`)).toBe(TOKEN);
    expect(extractInvitationToken(`http://127.0.0.1:3055/i/${TOKEN}?source=sms`)).toBe(TOKEN);
  });

  it("returns null for empty input", () => {
    expect(extractInvitationToken("")).toBeNull();
    expect(extractInvitationToken("   ")).toBeNull();
  });

  it("returns null for anything that cannot be a token", () => {
    expect(extractInvitationToken("not a token")).toBeNull();
    expect(extractInvitationToken("short")).toBeNull();
    expect(extractInvitationToken("has spaces in it and is long enough to look real")).toBeNull();
    expect(extractInvitationToken("http://127.0.0.1:3055/clinic/login")).toBeNull();
  });
});
