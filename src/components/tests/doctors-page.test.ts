import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/lib/server/demo-photos", () => ({ demoPhotos: async () => ({}) }));
vi.mock("@/lib/server/locale", () => ({ getLocale: async () => "en" }));

async function directory(query: Record<string, string | string[] | undefined>) {
  const listDoctors = vi.fn(async () => []);
  vi.resetModules();
  vi.doMock("@/lib/server/doctors", () => ({ listDoctors }));
  const { default: Page } = await import("@/app/doctors/page");
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve(query) as never }),
  );
  return { html, search: (listDoctors.mock.calls[0] as unknown[])[0] };
}

describe("the directory with an address that repeats a name", () => {
  it("answers, as for an empty search, when q is given twice", async () => {
    const { html, search } = await directory({ q: ["a", "b"] });
    expect(html).toContain("<h1>");
    expect(search).toEqual({ q: "", city: "", specialty: "", gender: "" });
  });

  it("keeps a value only when it is one text, for every field", async () => {
    const { search } = await directory({
      q: ["a", "b"],
      city: ["Lahore", "Karachi"],
      specialty: ["Dentist", "Dentist"],
      gender: "female",
    });
    expect(search).toEqual({ q: "", city: "", specialty: "", gender: "female" });
  });

  it("still searches by one value", async () => {
    const { search } = await directory({ q: "cough", city: "Peshawar" });
    expect(search).toEqual({ q: "cough", city: "Peshawar", specialty: "", gender: "" });
  });
});
