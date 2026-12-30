import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Avatar from "../Avatar";

const shown = (props: Parameters<typeof Avatar>[0]) =>
  renderToStaticMarkup(createElement(Avatar, props));

describe("the circle beside a name", () => {
  it("holds the initials of a person without a picture", () => {
    for (const photo of [undefined, null]) {
      const html = shown({ name: "Dr. Sidra Malik", photo });
      expect(html).toContain(">SM<");
      expect(html).not.toContain("<img");
    }
  });

  it("holds the picture, which says nothing the name beside it does not", () => {
    const html = shown({ name: "Dr. Sidra Malik", photo: "/img/people/doctor01.webp" });
    expect(html).toContain('src="/img/people/doctor01.webp"');
    expect(html).toContain('alt=""');
    expect(html).toContain('class="avatar"');
    expect(html).not.toContain("SM");
  });
});
