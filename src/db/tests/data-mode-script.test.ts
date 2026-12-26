import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// The script changes the live site, so it is tested against fake `vercel` and `curl`
// programs that only write a log. Nothing here reaches a network.
const SCRIPT = join(__dirname, "../../../scripts/data-mode.sh");

const ALLOWED = [
  "DATA_MODE",
  "DEMO_DATABASE_URL",
  "DEMO_PHONE_ENCRYPTION_KEY",
  "DEMO_SESSION_SECRET",
];
const SECRETS = {
  url: "postgresql://hf_demo.ref:UrlSecretPw99@demo-host.example:6543/postgres",
  key: "DemoKeySecret-0123456789-abcdefghijklmnopqrstuv",
  session: "DemoSessionSecret-abcdef0123456789",
};
const ENV_LS_WITH_DEMO = `
 name                          value   type       environments  created
 DATABASE_URL                  Hidden  Sensitive  Production    4d ago
 PHONE_ENCRYPTION_KEY          Hidden  Sensitive  Production    4d ago
 SESSION_SECRET                Hidden  Sensitive  Production    4d ago
 DEMO_DATABASE_URL             Hidden  Sensitive  Production    1m ago
 DEMO_PHONE_ENCRYPTION_KEY     Hidden  Sensitive  Production    1m ago
 DEMO_SESSION_SECRET           Hidden  Sensitive  Production    1m ago
`;
const ENV_LS_WITHOUT_DEMO = `
 name                          value   type       environments  created
 DATABASE_URL                  Hidden  Sensitive  Production    4d ago
 PHONE_ENCRYPTION_KEY          Hidden  Sensitive  Production    4d ago
 SESSION_SECRET                Hidden  Sensitive  Production    4d ago
`;

let dir: string;

function write(path: string, body: string, executable = false) {
  writeFileSync(path, body);
  if (executable) chmodSync(path, 0o755);
}

function setMode(mode: string) {
  writeFileSync(join(dir, "mode"), mode);
}

function demoFiles(
  url = SECRETS.url,
  keys = `PHONE_ENCRYPTION_KEY=${SECRETS.key}\nSESSION_SECRET=${SECRETS.session}\n`,
) {
  write(
    join(dir, "healthflow-demo.env"),
    `DATABASE_URL='${url}'\nHF_DEMO_ROLE_PASSWORD='not-needed'\n`,
  );
  write(
    join(dir, "healthflow-demo.keys.env"),
    `${keys}DEMO_PASSWORD=SignInPw-0123456789\n`,
  );
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "data-mode-"));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  write(
    join(bin, "vercel"),
    `#!/usr/bin/env bash
echo "vercel $*" >> "$FAKE_LOG"
if [ "$1 $2" = "env add" ]; then
  value=$(cat)
  echo "  stdin_length=\${#value}" >> "$FAKE_LOG"
  if [ "$3" = "DATA_MODE" ]; then
    echo "  value=$value" >> "$FAKE_LOG"
    printf '%s' "$value" > "$FAKE_DIR/pending"
  fi
fi
if [ "$1 $2" = "env ls" ]; then cat "$FAKE_DIR/env-ls"; fi
if [ "$1" = "inspect" ]; then
  printf 'General\\n\\n    id\\t\\tdpl_FAKE\\n    target\\tproduction\\n    url\\t\\thttps://fake.vercel.app\\n'
fi
if [ "$1" = "redeploy" ]; then
  [ -n "$FAKE_REDEPLOY_FAIL" ] && exit 1
  [ -z "$FAKE_NO_FLIP" ] && cp "$FAKE_DIR/pending" "$FAKE_DIR/mode"
fi
exit 0
`,
    true,
  );
  write(
    join(bin, "curl"),
    `#!/usr/bin/env bash
echo "curl $*" >> "$FAKE_LOG"
[ -f "$FAKE_DIR/unreachable" ] && exit 7
if [ -f "$FAKE_DIR/body" ]; then cat "$FAKE_DIR/body"; exit 0; fi
ok=true
[ -n "$FAKE_DB_DOWN" ] && ok=false
printf '{"ok":%s,"database":"up","mode":"%s"}' "$ok" "$(cat "$FAKE_DIR/mode")"
`,
    true,
  );
  setMode("real");
  write(join(dir, "pending"), "real");
  write(join(dir, "env-ls"), ENV_LS_WITH_DEMO);
  write(join(dir, "log"), "");
  demoFiles();
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(args: string[], extraEnv: Record<string, string> = {}) {
  const result = spawnSync("bash", [SCRIPT, ...args], {
    encoding: "utf8",
    env: {
      NODE_ENV: "test",
      PATH: `${join(dir, "bin")}:${process.env.PATH}`,
      HOME: dir,
      FAKE_DIR: dir,
      FAKE_LOG: join(dir, "log"),
      HF_SITE: "https://site.test",
      HF_DEMO_DIR: dir,
      HF_POLL_SECONDS: "0",
      HF_POLL_TRIES: "3",
      ...extraEnv,
    },
  });
  const log = readFileSync(join(dir, "log"), "utf8");
  return {
    status: result.status,
    out: `${result.stdout}${result.stderr}`,
    log,
    calls: log.split("\n").filter((line) => line.startsWith("vercel ")),
  };
}

/** Every variable the script adds or removes, taken from what it ran. */
function touched(calls: string[]): string[] {
  return calls
    .map((line) => line.match(/^vercel env (?:add|rm|remove|update) (\S+)/)?.[1])
    .filter((name): name is string => Boolean(name));
}

/** The values the script wrote to DATA_MODE, in order. */
function modeWrites(log: string): string[] {
  return [...log.matchAll(/^ {2}value=(.*)$/gm)].map((m) => m[1]);
}

describe("scripts/data-mode.sh switching", () => {
  it("switches the live site to demo data, redeploys, and waits until the site confirms it", () => {
    const { status, out, calls, log } = run(["demo", "--yes"]);

    expect(status).toBe(0);
    expect(touched(calls)).toEqual(["DATA_MODE"]);
    expect(modeWrites(log)).toEqual(["demo"]);
    const add = calls.findIndex((c) =>
      c.startsWith("vercel env add DATA_MODE production"),
    );
    const redeploy = calls.findIndex((c) => c.startsWith("vercel redeploy"));
    expect(add).toBeGreaterThanOrEqual(0);
    expect(redeploy).toBeGreaterThan(add);
    expect(calls[redeploy]).toContain("--target production");
    expect(calls[redeploy]).toContain("dpl_FAKE");
    expect(calls[add]).toContain("--sensitive");
    expect(out).toContain("now serves demo data");
  });

  it("switches back to the real data", () => {
    setMode("demo");

    const { status, log, out } = run(["real", "--yes"]);

    expect(status).toBe(0);
    expect(modeWrites(log)).toEqual(["real"]);
    expect(out).toContain("now serves real data");
  });

  it("writes real again even when the site already says real, so a half-done switch can be repaired", () => {
    const { status, log, calls } = run(["real", "--yes"]);

    expect(status).toBe(0);
    expect(modeWrites(log)).toEqual(["real"]);
    expect(calls.some((c) => c.startsWith("vercel redeploy"))).toBe(true);
  });

  it("does nothing when the site already serves demo data", () => {
    setMode("demo");

    const { status, out, calls } = run(["demo", "--yes"]);

    expect(status).toBe(0);
    expect(out).toContain("Nothing to do");
    expect(calls).toEqual([]);
  });

  it("never writes the real database URL or either real secret, in any command", () => {
    const all = [
      run(["demo", "--yes"]).calls,
      run(["real", "--yes"]).calls,
      run(["setup", "--yes"]).calls,
    ].flat();

    expect(touched(all).length).toBeGreaterThan(0);
    for (const name of touched(all)) expect(ALLOWED).toContain(name);
    expect(all.join("\n")).not.toMatch(
      /env (?:add|rm|remove) (DATABASE_URL|PHONE_ENCRYPTION_KEY|SESSION_SECRET)/,
    );
  });

  it("refuses demo mode while the demo variables are missing, so the live site is never left broken", () => {
    write(join(dir, "env-ls"), ENV_LS_WITHOUT_DEMO);

    const { status, out, calls } = run(["demo", "--yes"]);

    expect(status).not.toBe(0);
    expect(out).toContain("setup");
    expect(touched(calls)).toEqual([]);
    expect(calls.some((c) => c.startsWith("vercel redeploy"))).toBe(false);
  });
});

describe("scripts/data-mode.sh failures", () => {
  it("puts DATA_MODE back and says so when the redeploy fails", () => {
    const { status, out, log } = run(["demo", "--yes"], { FAKE_REDEPLOY_FAIL: "1" });

    expect(status).not.toBe(0);
    expect(modeWrites(log)).toEqual(["demo", "real"]);
    expect(out).toContain("put back to 'real'");
  });

  it("tells you how to undo it when the site never reports the new mode", () => {
    const { status, out, log } = run(["demo", "--yes"], { FAKE_NO_FLIP: "1" });

    expect(status).not.toBe(0);
    expect(out).toContain("did not take effect");
    expect(out).toContain("scripts/data-mode.sh real");
    expect(modeWrites(log)).toEqual(["demo"]);
  });

  it("does not report success while the site's database is not answering", () => {
    const { status, out } = run(["demo", "--yes"], { FAKE_DB_DOWN: "1" });

    expect(status).not.toBe(0);
    expect(out).not.toContain("Done.");
  });

  it("refuses demo mode, and changes nothing, while the live site has no demo-mode code, an error page, or no answer", () => {
    for (const setup of [
      () => setMode(""),
      () => write(join(dir, "body"), "<html>500 FUNCTION_INVOCATION_FAILED</html>"),
      () => write(join(dir, "unreachable"), ""),
    ]) {
      setup();
      const { status, calls } = run(["demo", "--yes"]);
      expect(status).not.toBe(0);
      expect(calls).toEqual([]);
      rmSync(join(dir, "body"), { force: true });
      rmSync(join(dir, "unreachable"), { force: true });
    }
  });

  it("lets real run when the site is crashing, because that is when it is needed", () => {
    write(join(dir, "body"), "<html>500 FUNCTION_INVOCATION_FAILED</html>");
    write(join(dir, "pending"), "real");
    // The redeploy fixes the site: the fake serves the health check again.
    write(
      join(dir, "bin", "vercel"),
      `#!/usr/bin/env bash
echo "vercel $*" >> "$FAKE_LOG"
if [ "$1 $2" = "env add" ]; then value=$(cat); echo "  value=$value" >> "$FAKE_LOG"; fi
if [ "$1" = "inspect" ]; then printf '    id\\t\\tdpl_FAKE\\n    target\\tproduction\\n'; fi
if [ "$1" = "redeploy" ]; then rm -f "$FAKE_DIR/body"; fi
exit 0
`,
      true,
    );

    const { status, log } = run(["real", "--yes"]);

    expect(status).toBe(0);
    expect(modeWrites(log)).toEqual(["real"]);
  });

  it("refuses an unknown option instead of ignoring it, so a typo cannot switch the site", () => {
    const { status, calls, out } = run(["demo", "--dryrun"]);

    expect(status).not.toBe(0);
    expect(out).toContain("--dryrun");
    expect(calls).toEqual([]);
  });

  it("refuses extra arguments", () => {
    const { status, calls } = run(["demo", "real", "--yes"]);

    expect(status).not.toBe(0);
    expect(calls).toEqual([]);
  });

  it("will not change the live site without --yes when it is not run in a terminal", () => {
    for (const command of ["demo", "real", "setup"]) {
      const { status, out, calls } = run([command]);
      expect(status).not.toBe(0);
      expect(out).toContain("--yes");
      expect(touched(calls)).toEqual([]);
    }
  });

  it("accepts only real, demo, setup or status", () => {
    for (const args of [["bogus"], []]) {
      const { status, calls } = run(args);
      expect(status).toBe(2);
      expect(calls).toEqual([]);
    }
  });
});

describe("scripts/data-mode.sh setup", () => {
  it("stores the demo database URL and keys under DEMO_ names, without putting a value in a command line or log", () => {
    const { status, out, log, calls } = run(["setup", "--yes"]);

    expect(status).toBe(0);
    expect(touched(calls).sort()).toEqual(
      ["DEMO_DATABASE_URL", "DEMO_PHONE_ENCRYPTION_KEY", "DEMO_SESSION_SECRET"].sort(),
    );
    expect(calls.every((c) => c.includes(" production"))).toBe(true);
    for (const secret of Object.values(SECRETS)) {
      expect(log).not.toContain(secret);
      expect(out).not.toContain(secret);
    }
    expect(log).not.toContain("SignInPw");
    expect(out).not.toContain("UrlSecretPw99");
    expect(log).toContain(`stdin_length=${SECRETS.url.length}`);
  });

  it("takes values from the demo files only, never from the caller's own environment", () => {
    // The keys file has no SESSION_SECRET; the shell has one (and a database URL) set.
    demoFiles(SECRETS.url, `PHONE_ENCRYPTION_KEY=${SECRETS.key}\n`);

    const { status, calls } = run(["setup", "--yes"], {
      SESSION_SECRET: "REAL-session-secret-from-the-shell",
      DATABASE_URL: "postgresql://realuser:realpw@real-host:6543/postgres",
      PHONE_ENCRYPTION_KEY: "REAL-key-from-the-shell-0123456789abcdef",
    });

    expect(status).not.toBe(0);
    expect(touched(calls)).toEqual([]);
  });

  it("reads values as plain text, so $ in a password is not expanded or run", () => {
    const url = "postgresql://hf_demo.ref:pa$word9$1x@demo-host.example:6543/postgres";
    demoFiles(url);

    const { status, log, out } = run(["setup", "--yes"]);

    expect(status).toBe(0);
    expect(log).toContain(`stdin_length=${url.length}`);
    expect(out).not.toContain("unbound");
  });

  it("refuses a database whose user does not look like the demo database", () => {
    demoFiles(
      "postgresql://postgres.realprojectref:RealPw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres",
    );

    const { status, out, calls } = run(["setup", "--yes"]);

    expect(status).not.toBe(0);
    expect(out).toContain("hf_demo");
    expect(touched(calls)).toEqual([]);
  });

  it("never prints any part of the password, whatever the URL looks like", () => {
    for (const url of [
      "postgresql://hf_demo.ref:Top@Secret9@demo-host.example:6543/postgres",
      "postgresql://hf_demo.ref@demo-host.example:6543/postgres?password=QuerySecret9",
      "postgresql://hf_demo.ref:Plain-Secret9@demo-host.example/postgres",
    ]) {
      demoFiles(url);
      const { out, log } = run(["setup", "--yes"]);
      for (const fragment of ["Secret9", "Top@", "QuerySecret9", "Plain-"]) {
        expect(out).not.toContain(fragment);
        expect(log).not.toContain(fragment);
      }
    }
  });

  it("refuses setup when a demo key is shorter than 32 characters", () => {
    demoFiles(
      SECRETS.url,
      `PHONE_ENCRYPTION_KEY=short\nSESSION_SECRET=${SECRETS.session}\n`,
    );

    const { status, calls } = run(["setup", "--yes"]);

    expect(status).not.toBe(0);
    expect(touched(calls)).toEqual([]);
  });

  it("shows the commands and stores nothing with --dry-run", () => {
    const { status, out, calls } = run(["setup", "--dry-run"]);

    expect(status).toBe(0);
    expect(out).toContain("DEMO_DATABASE_URL");
    expect(out).toContain("nothing stored");
    expect(touched(calls)).toEqual([]);
  });
});

describe("scripts/data-mode.sh status", () => {
  it("reports which data the live site serves", () => {
    setMode("demo");

    const { status, out, calls } = run(["status"]);

    expect(status).toBe(0);
    expect(out).toContain("serves: demo data");
    expect(calls).toEqual([]);
  });

  it("says plainly when the site has no demo mode, an error page, or no answer", () => {
    setMode("");
    expect(run(["status"]).out).toContain("no demo-mode code yet");

    write(join(dir, "body"), "<html>500 FUNCTION_INVOCATION_FAILED</html>");
    expect(run(["status"]).out).toContain("error page");
    rmSync(join(dir, "body"));

    write(join(dir, "unreachable"), "");
    expect(run(["status"]).out).toContain("cannot be reached");
  });

  it("warns when the database is not answering", () => {
    setMode("demo");

    expect(run(["status"], { FAKE_DB_DOWN: "1" }).out).toContain("WARNING");
  });

  it("shows the commands and changes nothing with --dry-run", () => {
    const { status, out, calls } = run(["demo", "--dry-run"]);

    expect(status).toBe(0);
    expect(out).toContain("DATA_MODE");
    expect(touched(calls)).toEqual([]);
    expect(calls.some((c) => c.startsWith("vercel redeploy"))).toBe(false);
  });
});
