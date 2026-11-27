import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every "/patient" link on the landing page must sit behind the accounts flag
// (ADR-0009). A link outside it sends a visitor to a 404 on the default build.
describe("landing page patient-account links", () => {
  const source = readFileSync("src/app/page.tsx", "utf8");

  it("only mentions a /patient path inside a patientAccountsEnabled() branch", () => {
    const lines = source.split("\n");
    lines.forEach((line, index) => {
      if (!/["']\/patient/.test(line)) return;
      const before = lines.slice(Math.max(0, index - 12), index + 1).join("\n");
      expect(before, `line ${index + 1}: ${line.trim()}`).toMatch(/patientAccountsEnabled\(\)/);
    });
  });
});
