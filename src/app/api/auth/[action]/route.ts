import type { Gender } from "@/db/schema";
import { resolveLocale } from "@/i18n/locale";
import { hashWithSessionSecret } from "@/lib/crypto";
import { safeNext, signInPath } from "@/lib/next-path";
import { login, registerDoctor, registerPatient } from "@/lib/server/accounts";
import { body, publicRoute, text } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
import { clientIp } from "@/lib/server/http";
import { consumeLoginRateLimits, consumeRateLimit } from "@/lib/server/rate-limit";
import { endSession, setSessionCookie } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

/**
 * `next` is the page the person came from. It is taken from the request, so it is checked
 * here whatever the form did; a page for another role sends them home by itself.
 */
async function signIn(
  identifier: string,
  password: string,
  ipHash: string,
  next?: unknown,
) {
  const { token, user } = await login({ identifier, password, ipHash });
  await setSessionCookie(token);
  const unverified = user.role === "patient" && !user.verified;
  if (unverified) return { home: signInPath(next, "/verify") };
  return { home: safeNext(next) ?? homePathFor(user.role) };
}

async function register(
  role: "patient" | "doctor",
  data: Record<string, unknown>,
  ipHash: string,
) {
  const limit = await consumeRateLimit(`register:${ipHash}`, 10, 600);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  const account = {
    fullName: text(data.fullName),
    email: text(data.email),
    mobile: text(data.mobile),
    password: text(data.password),
    locale: resolveLocale(data.locale),
  };
  if (role === "patient") await registerPatient(account);
  else {
    await registerDoctor({
      ...account,
      specialty: text(data.specialty),
      city: text(data.city),
      qualifications: text(data.qualifications),
      registrationNumber: text(data.registrationNumber),
      languages: text(data.languages),
      yearsExperience: Number(data.yearsExperience),
      gender: (["female", "male", "other"].includes(text(data.gender))
        ? text(data.gender)
        : "undisclosed") as Gender,
    });
  }
  return signIn(
    account.email.trim() || account.mobile,
    account.password,
    ipHash,
    data.next,
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;
  return publicRoute(request, async () => {
    if (action === "logout") {
      await endSession();
      return { home: "/" };
    }
    const data = await body(request);
    const ipHash = hashWithSessionSecret(clientIp(request));
    if (action === "login") {
      const identifier = text(data.identifier);
      const limit = await consumeLoginRateLimits(ipHash, identifier);
      if (!limit.allowed) throw new AppError("rate_limited", 429);
      return signIn(identifier, text(data.password), ipHash, data.next);
    }
    if (action === "register") return register("patient", data, ipHash);
    if (action === "register-doctor") return register("doctor", data, ipHash);
    throw new AppError("not_found", 404);
  });
}
