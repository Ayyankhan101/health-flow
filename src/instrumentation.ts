/** Runs once when the server starts, before it takes a request. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { assertProductionEnv } = await import("./lib/startup-check");
  try {
    assertProductionEnv(process.env);
  } catch (error) {
    // Next only logs a throw here and keeps serving, so end the process.
    console.error((error as Error).message);
    process.exit(1);
  }
}
