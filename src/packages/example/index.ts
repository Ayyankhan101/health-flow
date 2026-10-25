/**
 * Copy-me template for a deep module. Delete this package once real ones exist.
 * The entry point exposes behaviour; the implementation stays in `lib/`.
 */
import { shout } from "./lib/impl";

export function greet(name: string): string {
  return shout(`hello ${name}`);
}
