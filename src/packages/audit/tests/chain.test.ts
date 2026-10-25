import { describe, expect, it } from "vitest";
import { computeHash, verifyChain, type AuditEventInput } from "../index";

const base = (action: string, minute: number): AuditEventInput => ({
  action,
  actorType: "doctor",
  actorId: "doc-1",
  subjectType: "report",
  subjectId: "rep-1",
  metadata: { minute, note: "x" },
  createdAt: `2026-10-23T10:${String(minute).padStart(2, "0")}:00.000Z`,
});

function buildChain() {
  let prevHash: string | null = null;
  return ["viewed", "corrected", "reviewed"].map((action, index) => {
    const event = base(action, index);
    const hash = computeHash(prevHash, event);
    const record = { id: `evt-${index}`, ...event, prevHash, hash };
    prevHash = hash;
    return record;
  });
}

describe("audit chain", () => {
  it("accepts an intact chain", () => {
    expect(verifyChain(buildChain()).valid).toBe(true);
  });

  it("detects an edited event", () => {
    const chain = buildChain();
    chain[1] = {
      ...chain[1],
      metadata: { minute: 1, note: "changed" },
    };
    const result = verifyChain(chain);
    expect(result.valid).toBe(false);
    expect(result.brokenAtId).toBe("evt-1");
    expect(result.reason).toBe("hash_mismatch");
  });

  it("detects a removed event", () => {
    const chain = buildChain();
    chain.splice(1, 1);
    const result = verifyChain(chain);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("link_mismatch");
  });

  it("detects reordered events", () => {
    const chain = buildChain();
    const swapped = [chain[1], chain[0], chain[2]];
    expect(verifyChain(swapped).valid).toBe(false);
  });

  it("hashes independently of object key order", () => {
    const first = computeHash(null, {
      ...base("viewed", 0),
      metadata: { a: 1, b: 2 },
    });
    const second = computeHash(null, {
      ...base("viewed", 0),
      metadata: { b: 2, a: 1 },
    });
    expect(first).toBe(second);
  });
});
