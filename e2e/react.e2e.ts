import { expect, test } from "@playwright/test";

/**
 * The pages run on the copy of React inside Next, not on the one in package.json. That
 * copy lost its place when a part of the page's data arrived just as it waited for it,
 * reported error 418 and drew the whole page again: see scripts/next-react-loader.cjs.
 * This asks the React that the built site really sends.
 */
test("a part that arrives while React waits for it does not start the page over", async ({
  page,
}) => {
  await page.goto("/signin");
  const result = await page.evaluate(async () => {
    type Load = ((id: string) => any) & { m: Record<string, unknown> };
    let load: Load | undefined;
    (window as any).webpackChunk_N_E.push([["react-test"], {}, (r: Load) => (load = r)]);
    const find = (name: string) => {
      const id = Object.keys(load!.m).find((key) =>
        new RegExp(`\\w\\.${name}=`).test(String(load!.m[key])),
      );
      if (!id) throw new Error(`no module of the site exports ${name}`);
      return load!(id);
    };
    const { hydrateRoot } = find("hydrateRoot");
    const React = find("startTransition");

    // As the page's data comes in: a part says itself whether it has arrived. This one
    // arrives just after React first asks for it.
    const chunk = {
      status: "pending",
      waiting: [] as (() => void)[],
      then(done: () => void) {
        if (chunk.status === "fulfilled") done();
        else chunk.waiting.push(done);
      },
    };
    let asked = 0;
    const part = {
      $$typeof: Symbol.for("react.lazy"),
      _payload: chunk,
      _init() {
        asked += 1;
        if (chunk.status === "fulfilled") return "value";
        queueMicrotask(() => {
          chunk.status = "fulfilled";
          for (const done of chunk.waiting.splice(0)) done();
        });
        throw chunk;
      },
    };

    const container = document.createElement("div");
    container.innerHTML = "<main><label>value</label><p>after</p></main>";
    document.body.append(container);
    const label = container.querySelector("label");
    const errors: string[] = [];
    React.startTransition(() => {
      hydrateRoot(
        container,
        React.createElement(
          "main",
          null,
          React.createElement("label", null, part),
          React.createElement("p", null, "after"),
        ),
        { onRecoverableError: (error: Error) => errors.push(error.message) },
      );
    });
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      errors,
      sameLabel: container.querySelector("label") === label,
      html: container.innerHTML,
      waited: asked > 1,
    };
  });
  expect(result).toEqual({
    errors: [],
    sameLabel: true,
    html: "<main><label>value</label><p>after</p></main>",
    waited: true,
  });
});
