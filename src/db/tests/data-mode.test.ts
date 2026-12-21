import { describe, expect, it } from "vitest";
import { dataConfig, dataMode } from "../config";

const REAL = {
  DATABASE_URL: "postgresql://real-user:real-pw@real-host:6543/postgres",
  PHONE_ENCRYPTION_KEY: "real-key-0123456789-abcdefghijklmnopqrstuv",
  SESSION_SECRET: "real-session-secret",
};
const DEMO = {
  DEMO_DATABASE_URL: "postgresql://demo-user:demo-pw@demo-host:6543/postgres",
  DEMO_PHONE_ENCRYPTION_KEY: "demo-key-0123456789-abcdefghijklmnopqrstuv",
  DEMO_SESSION_SECRET: "demo-session-secret",
};

describe("data mode", () => {
  it("is real when DATA_MODE is not set, empty or real", () => {
    expect(dataMode({})).toBe("real");
    expect(dataMode({ DATA_MODE: "" })).toBe("real");
    expect(dataMode({ DATA_MODE: "  " })).toBe("real");
    expect(dataMode({ DATA_MODE: "real" })).toBe("real");
  });

  it("is demo only for the word demo, ignoring case and a trailing newline", () => {
    expect(dataMode({ DATA_MODE: "demo" })).toBe("demo");
    expect(dataMode({ DATA_MODE: "Demo\n" })).toBe("demo");
  });

  it("refuses any other value instead of guessing", () => {
    expect(() => dataMode({ DATA_MODE: "true" })).toThrow(/DATA_MODE/);
    expect(() => dataMode({ DATA_MODE: "demo2" })).toThrow(/DATA_MODE/);
    expect(() => dataMode({ DATA_MODE: "production" })).toThrow(/DATA_MODE/);
  });
});

describe("data config", () => {
  it("uses the real values in real mode and ignores the demo ones", () => {
    expect(dataConfig({ ...REAL, ...DEMO })).toEqual({
      mode: "real",
      databaseUrl: REAL.DATABASE_URL,
      encryptionKey: REAL.PHONE_ENCRYPTION_KEY,
      sessionSecret: REAL.SESSION_SECRET,
    });
    expect(dataConfig({ ...REAL, ...DEMO, DATA_MODE: "real" }).mode).toBe("real");
  });

  it("leaves a missing real value undefined, so each caller keeps its own error", () => {
    expect(dataConfig({})).toEqual({
      mode: "real",
      databaseUrl: undefined,
      encryptionKey: undefined,
      sessionSecret: undefined,
    });
  });

  it("uses only the demo values in demo mode, never the real ones", () => {
    expect(dataConfig({ ...REAL, ...DEMO, DATA_MODE: "demo" })).toEqual({
      mode: "demo",
      databaseUrl: DEMO.DEMO_DATABASE_URL,
      encryptionKey: DEMO.DEMO_PHONE_ENCRYPTION_KEY,
      sessionSecret: DEMO.DEMO_SESSION_SECRET,
    });
  });

  it("refuses demo mode when a demo value is missing, and never falls back to a real one", () => {
    for (const missing of Object.keys(DEMO)) {
      const env: Record<string, string | undefined> = {
        ...REAL,
        ...DEMO,
        DATA_MODE: "demo",
        [missing]: undefined,
      };
      expect(() => dataConfig(env)).toThrow(missing);
    }
  });

  it("refuses demo mode when a demo value is the same as its real counterpart", () => {
    const demoMode = { ...REAL, ...DEMO, DATA_MODE: "demo" };

    expect(() =>
      dataConfig({ ...demoMode, DEMO_DATABASE_URL: REAL.DATABASE_URL }),
    ).toThrow("DEMO_DATABASE_URL");
    expect(() =>
      dataConfig({ ...demoMode, DEMO_PHONE_ENCRYPTION_KEY: REAL.PHONE_ENCRYPTION_KEY }),
    ).toThrow("DEMO_PHONE_ENCRYPTION_KEY");
    expect(() =>
      dataConfig({ ...demoMode, DEMO_SESSION_SECRET: REAL.SESSION_SECRET }),
    ).toThrow("DEMO_SESSION_SECRET");
  });

  it("treats an empty demo value as missing", () => {
    expect(() =>
      dataConfig({ ...REAL, ...DEMO, DATA_MODE: "demo", DEMO_SESSION_SECRET: "" }),
    ).toThrow("DEMO_SESSION_SECRET");
  });

  it("names the missing variables in an error but never prints a value", () => {
    const env = { ...REAL, ...DEMO, DATA_MODE: "demo", DEMO_DATABASE_URL: undefined };
    let message = "";
    try {
      dataConfig(env);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("DEMO_DATABASE_URL");
    for (const value of [
      ...Object.values(REAL),
      DEMO.DEMO_PHONE_ENCRYPTION_KEY,
      DEMO.DEMO_SESSION_SECRET,
    ]) {
      expect(message).not.toContain(value);
    }
  });
});
