/**
 * Repairs the copy of React inside Next while the site is built (see next.config.ts).
 *
 * When a part of a page's data arrives just as React waits for it, React looks at the same
 * element again, but goes on from inside that element. It then finds the page different
 * from what the server sent, reports error 418 and draws the whole page again. React fixed
 * this in January 2026 (facebook/react#35494), after the copy that Next 15 ships. These
 * are the same lines: go back to the element before looking at it again.
 *
 * A Next with another copy of React stops the build here. If e2e/react.e2e.ts passes
 * without this file, remove it together with the rule in next.config.ts. Expect that with
 * Next 16: its default builder, Turbopack, does not use webpack rules at all, so run that
 * test after the upgrade. After a change to this file, delete .next/cache before you build.
 */
const AGAIN = /(resetHooksOnUnwind\((\w+)\);)(\s*default:)/g;

module.exports = function repairReact(source) {
  if (source.match(AGAIN)?.length !== 1) {
    throw new Error("Next ships another React now: read scripts/next-react-loader.cjs");
  }
  return source.replace(
    AGAIN,
    (_all, reset, fiber, next) => `${reset}
      if (${fiber} === hydrationParentFiber) {
        popToNextHostParent(${fiber});
        if (!isHydrating) isHydrating = true;
        else if (${fiber}.stateNode != null) nextHydratableInstance = ${fiber}.stateNode;
      }${next}`,
  );
};
