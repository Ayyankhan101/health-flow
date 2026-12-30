import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NoticeLine } from "../Header";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const notice = (href: string | null) => ({
  id: "n1",
  text: "A visit was booked. · Wed, 30 Dec 2026",
  unread: true,
  href,
});

describe("a notice in the bell", () => {
  it("is a link, reachable by keyboard, when it leads to a visit", () => {
    const html = renderToStaticMarkup(
      createElement(NoticeLine, { notice: notice("/appointments/visit") }),
    );
    expect(html).toMatch(/^<a [^>]*href="\/appointments\/visit"/);
    expect(html).toContain("A visit was booked.");
    expect(html).not.toContain("tabindex");
  });

  it("is plain text when it leads nowhere", () => {
    const html = renderToStaticMarkup(
      createElement(NoticeLine, { notice: notice(null) }),
    );
    expect(html).toMatch(/^<p /);
    expect(html).not.toContain("<a ");
  });
});
