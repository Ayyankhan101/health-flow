/**
 * Each screen is opened with an empty cache on a phone-sized window, through a
 * slowed network and processor. The server and database are local, so the times
 * hold the network's share and the pages' weight, not a hosted server's.
 */
import { ORIGIN } from "./env";
import { test, type Browser, type BrowserContext } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, rateLimit } from "@/db/schema";
import { finishConsultation } from "@/lib/server/consultation";
import { appointmentReport, reviewReport } from "@/lib/server/review";
import { aDoctor, aVisit, anAdmin, signIn } from "./fixtures";

const LIMIT_MS = 3000;
const RUNS = 3;
const CPU_SLOWDOWN = 4;
/** The task names no figures, so these follow the browser's own throttling presets, roughly. */
const NETWORKS = {
  "Fast 4G": { down: 9_000_000, up: 1_500_000, latency: 170 },
  "Slow 4G": { down: 1_440_000, up: 675_000, latency: 560 },
  "1 Mbps": { down: 1_000_000, up: 500_000, latency: 150 },
};
/** Right-to-left screens also fetch a font for their script. */
const URDU = ["/", "/doctors", "/intake", "/appointments", "/report/[id]"];

const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

async function sessionFor(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, email);
  await page.waitForURL((url) => url.pathname !== "/signin");
  const cookies = await context.cookies();
  await context.close();
  return cookies;
}

async function open(
  browser: Browser,
  cookies: Awaited<ReturnType<BrowserContext["cookies"]>>,
  path: string,
  network: (typeof NETWORKS)[keyof typeof NETWORKS],
  language: "en" | "ur",
) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addCookies(cookies);
  await context.addCookies([{ name: "hf_lang", value: language, url: ORIGIN }]);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  let bytes = 0;
  cdp.on("Network.loadingFinished", (event) => (bytes += event.encodedDataLength));
  let scriptFont = false;
  page.on("requestfinished", (request) => {
    if (request.url().includes("/fonts/noto-naskh-urdu-pashto")) scriptFont = true;
  });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: network.latency,
    downloadThroughput: network.down / 8,
    uploadThroughput: network.up / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await page.addInitScript(() => {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        (window as unknown as { lcp: number }).lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  const response = await page.goto(path, { waitUntil: "load", timeout: 120_000 });
  if (!response?.ok() || new URL(page.url()).pathname !== path) {
    throw new Error(`${path} did not open: ${response?.status()} at ${page.url()}`);
  }
  await page.waitForLoadState("networkidle");
  const times = await page.evaluate(() => ({
    load: performance.getEntriesByType("navigation")[0]!.duration,
    lcp: (window as unknown as { lcp?: number }).lcp ?? 0,
  }));
  await context.close();
  if (language === "ur" && !scriptFont) throw new Error(`${path}: no Urdu font loaded`);
  return { ...times, bytes };
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

test("measure every screen", async ({ browser }) => {
  await db.delete(rateLimit);
  const doctor = await aDoctor();
  const done = await aVisit(doctor.id, WORDS);
  const report = await appointmentReport(doctor.id, done.id);
  await reviewReport(doctor.id, done.id, {}, {}, report.version);
  await db
    .update(appointment)
    .set({ startsAt: new Date() })
    .where(eq(appointment.id, done.id));
  await finishConsultation(doctor.id, done.id, { notes: "Rest.", prescription: [] });
  const next = await aVisit(doctor.id, WORDS);
  const [visit] = await db.select().from(appointment).where(eq(appointment.id, next.id));

  const sessions = {
    visitor: [],
    patient: await sessionFor(browser, next.email),
    doctor: await sessionFor(browser, doctor.email),
    admin: await sessionFor(browser, (await anAdmin()).email),
  };
  const screens: [keyof typeof sessions, string][] = [
    ["visitor", "/"],
    ["visitor", "/doctors"],
    ["visitor", `/doctors/${doctor.id}`],
    ["visitor", "/signin"],
    ["visitor", "/register"],
    ["visitor", "/join"],
    ["patient", "/intake"],
    ["patient", "/appointments"],
    ["patient", `/appointments/${next.id}`],
    ["patient", `/report/${visit!.submissionId}`],
    ["patient", "/records"],
    ["patient", "/profile"],
    ["doctor", "/dashboard"],
    ["doctor", "/appointments"],
    ["doctor", `/appointments/${next.id}`],
    ["doctor", "/patients"],
    ["doctor", `/patients/${next.patientId}`],
    ["doctor", "/availability"],
    ["doctor", "/profile"],
    ["admin", "/admin"],
    ["admin", "/admin/doctors"],
    ["admin", "/admin/patients"],
    ["admin", "/admin/appointments"],
  ];

  const named = (path: string) => path.replace(/[0-9a-f-]{36}/, "[id]");
  const jobs = [
    ...screens.map(([who, path]) => [who, path, "en"] as const),
    // Signed-in Urdu screens are the patient's; the staff screens are English only.
    ...screens
      .filter(([who, path]) => who !== "doctor" && who !== "admin")
      .filter(([, path]) => URDU.includes(named(path)))
      .map(([who, path]) => [who, path, "ur"] as const),
  ];

  const rows = [];
  for (const [who, path, language] of jobs) {
    for (const [network, speed] of Object.entries(NETWORKS)) {
      const runs = [];
      for (let run = 0; run < RUNS; run += 1) {
        runs.push(await open(browser, sessions[who], path, speed, language));
      }
      const each = runs.map((r) => (r.load / 1000).toFixed(2)).join(" ");
      console.log(`RUNS ${named(path)} ${language} ${network}: ${each}`);
      const load = median(runs.map((r) => r.load));
      const lcp = median(runs.map((r) => r.lcp));
      rows.push({
        who,
        screen: named(path),
        language,
        network,
        "LCP s": (lcp / 1000).toFixed(2),
        "load s": (load / 1000).toFixed(2),
        KB: Math.round(median(runs.map((r) => r.bytes)) / 1024),
        "under 3 s": Math.max(load, lcp) < LIMIT_MS ? "yes" : "NO",
      });
    }
  }
  console.table(rows);
});
