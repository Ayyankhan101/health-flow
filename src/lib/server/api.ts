import type { Role } from "@/db/schema";
import type { SessionUser } from "./accounts";
import { AppError } from "./errors";
import { isSameOrigin, json, readJson } from "./http";
import { currentUser } from "./session";

async function answer(request: Request, run: () => Promise<unknown>): Promise<Response> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return json({ error: "bad_origin" }, 403);
  }
  try {
    const result = await run();
    return result instanceof Response ? result : json(result ?? { ok: true });
  } catch (error) {
    if (error instanceof AppError) return json({ error: error.code }, error.status);
    // The message only: a query error can carry its parameters in other fields.
    console.error(
      `request failed: ${new URL(request.url).pathname}: ${error instanceof Error ? error.name : "unknown"}`,
    );
    return json({ error: "server_error" }, 500);
  }
}

/** A route for people who are not signed in yet. */
export function publicRoute(request: Request, run: () => Promise<unknown>) {
  return answer(request, run);
}

/** A route for the named roles only. Ownership is checked again inside each query. */
export function userRoute(
  request: Request,
  roles: Role[],
  run: (user: SessionUser) => Promise<unknown>,
) {
  return answer(request, async () => {
    const user = await currentUser();
    if (!user) throw new AppError("not_signed_in", 401);
    if (!roles.includes(user.role)) throw new AppError("forbidden", 403);
    return run(user);
  });
}

/** The request body as an object; anything else reads as empty. */
export async function body(request: Request): Promise<Record<string, unknown>> {
  const data = await readJson<unknown>(request);
  return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
}

export const text = (value: unknown): string => (typeof value === "string" ? value : "");
