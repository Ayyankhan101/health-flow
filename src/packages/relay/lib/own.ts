import { createHmac } from "node:crypto";
import type { IceServer } from "./types";

/**
 * A login for a TURN server of one's own that shares a secret with this app (coturn's
 * `use-auth-secret`): the name says when it ends, and the password proves that the
 * secret made it. Nothing is stored, and the name tells nothing about the person.
 */
export function ownRelay(urls: string[], secret: string, endsAt: number): IceServer {
  const username = `${endsAt}:call`;
  const credential = createHmac("sha1", secret).update(username).digest("base64");
  return { urls, username, credential };
}
