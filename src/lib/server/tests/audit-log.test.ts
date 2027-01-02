/** The audit log only grows, and the nightly check notices when it was changed anyway. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import { despiteAuditRule, resetDatabase } from "@/db/testing";
import { appendAudit } from "../audit";
import { auditLogState, checkAuditLog, type Remembered } from "../audit-check";

beforeEach(async () => {
  await resetDatabase();
});

const write = (action: string) =>
  appendAudit({
    actorType: "system",
    actorId: null,
    action,
    subjectType: null,
    subjectId: null,
    metadata: { note: action },
  });
const entries = async () =>
  (await getPool().query("select action from audit_event order by seq")).rows.map(
    (row) => row.action,
  );

describe("the database keeps the audit log as it was written", () => {
  it.each([
    ["change an entry", "update audit_event set action = 'other'"],
    ["change no entry", "update audit_event set action = 'other' where false"],
    ["delete an entry", "delete from audit_event"],
    ["empty the log", "truncate audit_event"],
  ])("refuses to %s", async (_name, statement) => {
    await write("first");
    await expect(getPool().query(statement)).rejects.toThrow(
      "Entries of the audit log cannot be changed or deleted",
    );
    expect(await entries()).toEqual(["first"]);
  });

  it("still takes new entries", async () => {
    await write("first");
    await write("second");
    expect(await entries()).toEqual(["first", "second"]);
  });
});

const tamper = (statement: string) => getPool().query(despiteAuditRule(statement));
/** What the check keeps when everything it found is taken as known. */
async function rememberNow(): Promise<Remembered> {
  return (await checkAuditLog(db)).remember;
}

describe("checkAuditLog", () => {
  beforeEach(async () => {
    for (const action of ["one", "two", "three", "four"]) await write(action);
  });

  it("finds nothing in a log that only grew, however it is read", async () => {
    const before = await rememberNow();
    await write("five");
    for (const pageSize of [1, 2, 5, 1000]) {
      const result = await checkAuditLog(db, before, pageSize);
      expect(result).toMatchObject({ entries: 5, known: 0, breaks: [] });
      expect(result.remember.seq).toBe(5);
    }
  });

  it("finds nothing in an empty log", async () => {
    await resetDatabase();
    expect(await checkAuditLog(db)).toMatchObject({ entries: 0, breaks: [] });
  });

  it.each([
    ["changed", "update audit_event set action = 'x' where seq = 2", 2, "hash_mismatch"],
    ["deleted", "delete from audit_event where seq = 2", 3, "link_mismatch"],
  ])("finds an entry that was %s, in any page", async (_name, change, seq, reason) => {
    await tamper(change);
    for (const pageSize of [1, 2, 3, 1000]) {
      const { breaks } = await checkAuditLog(db, undefined, pageSize);
      expect(breaks).toEqual([{ seq, reason }]);
    }
  });

  it("finds an entry slipped in under a number that is taken, at the end of a page", async () => {
    await tamper(`insert into audit_event (actor_type, action, hash, prev_hash, seq)
      select actor_type, 'false', hash, prev_hash, seq from audit_event where seq = 2`);
    const { breaks } = await checkAuditLog(db, undefined, 2);
    expect(breaks.length).toBeGreaterThan(0);
  });

  it.each([
    ["its end was cut off", "delete from audit_event where seq > 2"],
    ["it was emptied", "delete from audit_event"],
  ])("finds that %s, which the chain alone does not show", async (_name, change) => {
    const before = await rememberNow();
    await tamper(change);
    expect((await checkAuditLog(db)).breaks).toEqual([]);
    expect((await checkAuditLog(db, before)).breaks).toEqual([
      { seq: 4, reason: "end_missing" },
    ]);
  });

  it("finds that the whole log was written again with hashes that fit", async () => {
    const before = await rememberNow();
    await resetDatabase();
    for (const action of ["one", "other", "three", "four", "five"]) await write(action);
    expect((await checkAuditLog(db)).breaks).toEqual([]);
    expect((await checkAuditLog(db, before)).breaks).toEqual([
      { seq: 4, reason: "end_missing" },
    ]);
  });

  it("stays quiet about a known break, and still finds the next one", async () => {
    await tamper("update audit_event set action = 'x' where seq = 2");
    const known = await rememberNow();
    expect(await checkAuditLog(db, known)).toMatchObject({ known: 1, breaks: [] });

    await tamper("update audit_event set action = 'y' where seq = 4");
    expect(await checkAuditLog(db, known)).toMatchObject({
      known: 1,
      breaks: [{ seq: 4, reason: "hash_mismatch" }],
    });
    // The same entry, changed once more.
    await tamper("update audit_event set action = 'z' where seq = 2");
    expect((await checkAuditLog(db, known)).breaks.map(({ seq }) => seq)).toEqual([2, 4]);
  });
});

describe("the nightly check", () => {
  let folder: string;
  let name: string;
  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), "audit-"));
    name = (await getPool().query("select current_database() as name")).rows[0].name;
    await write("one");
    await write("two");
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  const { DATABASE_URL } = process.env;
  // The demo database, while the site shows the real data: both are checked. Empty and not
  // left out, because the script would then read the developer's own address from .env.
  const night = (urls = { DATABASE_URL: "", DEMO_DATABASE_URL: DATABASE_URL }) =>
    spawnSync("npx", ["tsx", "scripts/check-audit.ts"], {
      encoding: "utf8",
      env: { ...process.env, ...urls, STATE_DIRECTORY: folder },
    });
  const memory = () => readFileSync(join(folder, `${name}.json`), "utf8");

  it("remembers the end of the log, and writes down that it looked", async () => {
    expect(await auditLogState()).toEqual({ state: "never" });
    const first = night();
    expect(first.stderr).toBe("");
    expect(first.status).toBe(0);
    expect(first.stdout).toContain(
      `${name}: 2 entries, first check, no break. Last entry 2 `,
    );
    expect(JSON.parse(memory())).toMatchObject({ seq: 2, known: [] });
    expect(await entries()).toEqual(["one", "two", "audit.checked"]);
    expect(await auditLogState()).toMatchObject({ state: "fine" });

    expect(night().stdout).toContain(`${name}: 3 entries, no break`);
    expect(JSON.parse(memory())).toMatchObject({ seq: 3 });
    const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    expect(await auditLogState(inThreeDays)).toMatchObject({ state: "late" });
  }, 60_000);

  it("fails on a break every night until a person accepts it", async () => {
    night();
    const before = memory();
    await tamper(
      "update audit_event set action = 'x', actor_id = 'secret' where seq = 1",
    );
    for (let nights = 0; nights < 2; nights += 1) {
      const result = night();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`${name}: BREAK at entry 1 (hash_mismatch)`);
      expect(result.stdout + result.stderr).not.toContain("secret");
      expect(JSON.parse(memory())).toMatchObject({ known: [] });
    }
    expect(await auditLogState()).toMatchObject({ state: "broken" });

    const accept = join(folder, `${name}.accept`);
    writeFileSync(accept, "");
    const accepted = night();
    expect(accepted.status).toBe(0);
    expect(accepted.stdout).toContain(`${name}: 5 entries, accepted 1 break.`);
    expect(existsSync(accept)).toBe(false);
    expect(await auditLogState()).toMatchObject({ state: "fine" });
    expect(night().stdout).toContain("no new break, 1 known");
  }, 60_000);

  it("fails when a database cannot be checked", () => {
    const missing = DATABASE_URL!.replace(/[^/]+$/, "no_such_database");
    const result = night({ DATABASE_URL: missing, DEMO_DATABASE_URL: DATABASE_URL });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("no_such_database");
    // The other one was still checked.
    expect(result.stdout).toContain(`${name}: 2 entries`);
  }, 30_000);

  it("uses up an acceptance even when the check then fails", () => {
    const accept = join(folder, "no_such_database.accept");
    writeFileSync(accept, "");
    const missing = DATABASE_URL!.replace(/[^/]+$/, "no_such_database");
    expect(night({ DATABASE_URL: "", DEMO_DATABASE_URL: missing }).status).toBe(1);
    // Left behind, it would silently accept whatever the next night finds.
    expect(existsSync(accept)).toBe(false);
  }, 30_000);

  it("fails when the database no longer refuses changes", async () => {
    await getPool().query(
      "alter table audit_event disable trigger audit_event_append_only",
    );
    try {
      const result = night();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`${name}: the database does not refuse changes`);
      expect(await auditLogState()).toMatchObject({ state: "open" });
      // Nothing to accept here: the rule has to come back.
      writeFileSync(join(folder, `${name}.accept`), "");
      expect(night().status).toBe(1);
    } finally {
      await getPool().query(
        "alter table audit_event enable always trigger audit_event_append_only",
      );
    }
    expect(night().status).toBe(0);
    expect(await auditLogState()).toMatchObject({ state: "fine" });
  }, 60_000);

  it("goes on remembering the end while a break waits for a person", async () => {
    await tamper("update audit_event set action = 'x' where seq = 1");
    expect(night().status).toBe(1);
    await write("later");
    expect(night().status).toBe(1);
    const { seq } = JSON.parse(memory());
    await tamper(`delete from audit_event where seq >= ${seq}`);
    const cut = night();
    expect(cut.stderr).toContain(`${name}: BREAK at entry 1 (hash_mismatch)`);
    expect(cut.stderr).toContain(`${name}: BREAK at entry ${seq} (end_missing)`);
    // And this one stays, although the log has a new end now.
    expect(night().stderr).toContain(`BREAK at entry ${seq} (end_missing)`);
  }, 60_000);
});
