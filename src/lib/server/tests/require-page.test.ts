import { beforeEach, describe, expect, it, vi } from "vitest";

const redirected: string[] = [];

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    redirected.push(to);
    throw new Error(`redirect:${to}`);
  },
}));

const person: { current: Record<string, unknown> | null } = { current: null };
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (person.current ? { value: "token" } : undefined),
    set: () => {},
    delete: () => {},
  }),
}));
vi.mock("../accounts", () => ({
  sessionUser: async () => person.current,
  logout: async () => {},
}));

async function reach(...rules: string[]) {
  vi.resetModules();
  const { requirePage } = await import("../session");
  try {
    await (requirePage as (...rules: string[]) => Promise<unknown>)(...rules);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

beforeEach(() => {
  redirected.length = 0;
  person.current = null;
});

describe("a page that needs somebody signed in", () => {
  it("sends a stranger to sign in and back to the page they came for", async () => {
    expect(await reach("patient", "/records")).toBe("redirect:/signin?next=%2Frecords");
    expect(await reach("doctor", "/appointments/abc")).toBe(
      "redirect:/signin?next=%2Fappointments%2Fabc",
    );
  });

  it("still works as it did when the page gives no address", async () => {
    expect(await reach("patient")).toBe("redirect:/signin");
    expect(await reach()).toBe("redirect:/signin");
  });

  it("does not carry an address that is not on this site", async () => {
    expect(await reach("patient", "//evil.example")).toBe("redirect:/signin");
  });

  it("sends a person of another role to their own home, not to the page", async () => {
    person.current = { role: "doctor", verified: true };
    expect(await reach("patient", "/records")).toBe("redirect:/dashboard");
    person.current = { role: "admin", verified: true };
    expect(await reach("doctor", "/dashboard")).toBe("redirect:/admin");
  });

  it("keeps the page through the code that an unverified patient must enter", async () => {
    person.current = { role: "patient", verified: false };
    expect(await reach("patient", "/records")).toBe("redirect:/verify?next=%2Frecords");
    expect(await reach("patient")).toBe("redirect:/verify");
  });

  it("lets the right person in", async () => {
    person.current = { role: "patient", verified: true };
    expect(await reach("patient", "/records")).toBeNull();
  });
});
