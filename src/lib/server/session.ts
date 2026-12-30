import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@/db/schema";
import { signInPath } from "@/lib/next-path";
import { SESSION_MAX_MS, homePathFor } from "@/packages/tenancy";
import { logout, sessionUser, type SessionUser } from "./accounts";
import { sessionCookieName, sessionCookieSecure } from "./http";

async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(sessionCookieName(process.env))?.value ?? null;
}

/** The signed-in person, looked up once per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await sessionToken();
  return token ? sessionUser(token) : null;
});

/** Route handlers only. The cookie outlives the idle limit; the database enforces it. */
export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(sessionCookieName(process.env), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: sessionCookieSecure(process.env),
    path: "/",
    maxAge: SESSION_MAX_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  const token = await sessionToken();
  if (token) await logout(token);
  (await cookies()).delete(sessionCookieName(process.env));
}

/** A role that may open the page, or the page's own path, to come back to after signing in. */
type PageRule = Role | `/${string}`;

const isRole = (rule: PageRule): rule is Role => !rule.startsWith("/");

/**
 * For pages: send strangers to sign-in and other roles to their own home. Name the
 * roles, and the page's own path when it can be returned to after signing in.
 */
export async function requirePage(...rules: PageRule[]): Promise<SessionUser> {
  const roles = rules.filter(isRole);
  const path = rules.find((rule) => !isRole(rule));
  const user = await currentUser();
  if (!user) redirect(signInPath(path));
  if (roles.length > 0 && !roles.includes(user.role)) redirect(homePathFor(user.role));
  if (user.role === "patient" && !user.verified) redirect(signInPath(path, "/verify"));
  return user;
}
