export type { Notifier, VerificationMessage } from "./lib/types";
export { FakeNotifier } from "./lib/fake";

import { FakeNotifier } from "./lib/fake";
import type { Notifier } from "./lib/types";

/**
 * `NOTIFY_PROVIDER` selects the sender; only `fake` exists today (no real
 * money, no real e-mail in the pilot). Real providers slot in here behind the
 * same Notifier interface without any caller changing.
 */
export function createNotifier(env: NodeJS.ProcessEnv = process.env): Notifier {
  const name = (env.NOTIFY_PROVIDER ?? "fake").trim().toLowerCase();
  if (name !== "fake") {
    throw new Error(`NOTIFY_PROVIDER=${name} is not a supported provider`);
  }
  return new FakeNotifier();
}
