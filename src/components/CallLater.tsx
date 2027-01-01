import type { ReactNode } from "react";
import Icon from "./Icon";

/**
 * The call button before the call opens: in its place but switched off, with the
 * reason beside it, so that nobody looks for a call that the page does not mention.
 */
export default function CallLater({
  join,
  children,
}: {
  join: string;
  children: ReactNode;
}) {
  return (
    <>
      <button type="button" className="btn" disabled>
        <Icon name="video" />
        {join}
      </button>
      <span className="quiet">{children}</span>
    </>
  );
}
