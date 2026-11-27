import { afterEach, describe, expect, it, vi } from "vitest";
import { patientAccountsEnabled } from "@/lib/features";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("patientAccountsEnabled", () => {
  it("is off unless it is switched on, so the pilot ships without patient accounts", () => {
    vi.stubEnv("PATIENT_ACCOUNTS", "");
    expect(patientAccountsEnabled()).toBe(false);
  });

  it("is on only for the exact value `on`", () => {
    vi.stubEnv("PATIENT_ACCOUNTS", "on");
    expect(patientAccountsEnabled()).toBe(true);
    for (const value of ["true", "1", "ON", "yes"]) {
      vi.stubEnv("PATIENT_ACCOUNTS", value);
      expect(patientAccountsEnabled(), value).toBe(false);
    }
  });
});
