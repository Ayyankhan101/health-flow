import "dotenv/config";
import { assertProductionEnv } from "../src/lib/startup-check";

// A production build runs this first, so a bad setting fails the build and the
// deployment already live stays up.
try {
  assertProductionEnv(process.env);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
