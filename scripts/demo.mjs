// pnpm demo            build for production, start, warm every route, print READY
// pnpm demo --quick    reuse the last build if the code has not changed since
// Never touches .next or port 3000, so a `next dev` can stay open beside it.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ANIRUDDH, PW, ROLES } from "../tests/perf/routes.mjs";

const root = fileURLToPath(new URL("../", import.meta.url)); const web = join(root, "apps/web"); const DIST = ".next-demo"; const PORT = Number(process.env.DEMO_PORT ?? 3100); const URL_ = `http://localhost:${PORT}`;
const env = { ...process.env, NEXT_DIST_DIR: DIST, NEXT_TELEMETRY_DISABLED: "1", NODE_ENV: "production", /* no beacon: a third party's rate limit must not put errors in the demo console */ NEXT_PUBLIC_SENTRY_DSN: "", EPICENTER_QUERY_LOG: "" };
const next = join(web, "node_modules/next/dist/bin/next"); const t0 = Date.now(); const say = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s] ${s}`); const die = (s) => { console.error(`\nNOT READY: ${s}\n`); process.exit(1); };
const sh = (c, a) => { try { return execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };

// 0. Hold the laptop awake from the first second, until this script exits. -u makes
// it a full wake: without it macOS drops back to sleep after 45 seconds of a dark wake.
// A closed lid on battery still sleeps, and nothing here can prevent that.
const awake = process.platform === "darwin" ? spawn("caffeinate", ["-dimsu", "-t", "86400", "-w", String(process.pid)], { stdio: "ignore" }) : null;
awake?.on("error", () => {});
let slept = 0, tick = Date.now(); setInterval(() => { const gap = Date.now() - tick - 1000; if (gap > 10_000) { slept += gap; console.warn(`WARNING: the laptop was asleep or frozen for ${Math.round(gap / 1000)}s. Keep the lid open and the charger in.`); } tick = Date.now(); }, 1000).unref();

// 1. Things that have spoiled a demo before.
if (process.platform === "darwin" && /Battery Power/.test(sh("pmset", ["-g", "batt"]))) console.warn("WARNING: running on battery. Plug in the charger.");
await new Promise((ok) => { const s = createServer().once("error", () => die(`port ${PORT} is already in use. Close the other Epicenter (or run: lsof -ti tcp:${PORT} -sTCP:LISTEN), then try again.`)).once("listening", () => s.close(ok)).listen(PORT); });
const supabase = readFileSync(join(web, ".env.local"), "utf8").match(/NEXT_PUBLIC_SUPABASE_URL="?(https:\/\/[^"\n]+)/)?.[1] ?? die("apps/web/.env.local has no Supabase address.");
await fetch(`${supabase}/auth/v1/health`, { signal: AbortSignal.timeout(8000) }).catch(() => die("can't reach the database. Check the Wi-Fi."));

// 2. Build. The fingerprint covers everything that ends up in the app.
const files = []; const walk = (d) => { for (const f of readdirSync(d)) { if (/^(node_modules|\.next.*|\.git|test-results)$/.test(f)) continue; const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (!/tsbuildinfo$|next-env\.d\.ts$|\.test\.ts$/.test(f)) files.push(p); } };
for (const d of ["apps/web", "packages/ai", "packages/ui", "packages/db/src"]) walk(join(root, d)); files.push(join(root, "pnpm-lock.yaml"));
const h = createHash("sha256"); for (const f of files.sort()) h.update(f).update(readFileSync(f)); const print = h.digest("hex"); const stamp = join(web, DIST, "epicenter-fingerprint");
const same = existsSync(stamp) && readFileSync(stamp, "utf8") === print && existsSync(join(web, DIST, "BUILD_ID"));
if (process.argv.includes("--quick") && same) say("Build is up to date, reusing it.");
else { say("Building for production (about a minute)…"); try { execFileSync(process.execPath, [next, "build"], { cwd: web, env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 5e7 }); } catch (e) { console.error(String(e.stdout ?? "").slice(-2500), String(e.stderr ?? "").slice(-2500)); die("the build failed."); } writeFileSync(stamp, print); tick = Date.now(); }

// 3. Start. caffeinate stops the laptop sleeping for as long as the server runs.
const server = spawn(process.execPath, [next, "start", "-p", String(PORT)], { cwd: web, env, stdio: ["ignore", "ignore", "pipe"] }); let closing = false;
server.stderr.on("data", (d) => { const s = String(d); if (!/ExperimentalWarning|trace-warnings/.test(s)) process.stderr.write(s); });
const stop = (code = 0) => { closing = true; server.kill(); awake?.kill(); process.exit(code); };
const fail = (s) => { console.error(`\nNOT READY: ${s}\n`); stop(1); };
server.on("exit", (code) => { if (!closing) fail(`the server stopped (code ${code}).`); });
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => stop(0)); process.on("exit", () => server.kill());
// Nothing may hang here on the day: if warming takes this long, say so and stop.
const watchdog = setTimeout(() => fail(`warming up took more than 4 minutes, stuck at ${where}.${slept ? " The laptop went to sleep during it." : ""} Run pnpm demo --quick to try again.`), 240_000); let where = "start";
for (let i = 0; ; i++) { if (await fetch(`${URL_}/login`).then((r) => r.ok, () => false)) break; if (i > 60) fail("the server did not start."); await new Promise((r) => setTimeout(r, 500)); }
say("Server is up. Warming every demo page…");

// 4. Warm up: every route, as every role. Real demo logins if given, test accounts otherwise.
const file = join(root, ".demo-logins.json"); const logins = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const st = (id) => ["", "/notes", "/compass", "/plan", "/roadmap", "/universities", "/shortlist", "/applications", "/documents", "/family"].map((x) => `/counsellor/students/${id}${x}`);
const visits = Object.entries(ROLES).map(([role, r]) => ({ who: r.email, pw: PW, routes: r.routes, role }));
const DEMO = { "l.venkataraman@indusdemo.test": [...ROLES.counsellor.routes.filter((x) => !x.includes("/students/") && !/\/reports\/./.test(x)), `/counsellor/reports/${ANIRUDDH}`, ...st(ANIRUDDH)], "aniruddh.kulkarni@indusdemo.test": ROLES.student.routes, "saanvi.krishnamurthy@indusdemo.test": ["/student/home", "/student/builder"], "dhruv.nambiar@indusdemo.test": ["/student/home", "/student/builder"], "parent.kulkarni@indusdemo.test": ["/parent", "/parent/profile", "/parent/compass", "/parent/notes"], "epicenter.admin@indusdemo.test": ["/admin/opportunities"] };
for (const [who, routes] of Object.entries(DEMO)) if (logins[who]) visits.push({ who, pw: logins[who], routes, role: "demo" });
const { chromium } = createRequire(join(root, "tests/e2e/package.json"))("@playwright/test"); const b = await chromium.launch(); const bad = []; let n = 0, slowest = ["", 0];
for (const v of visits) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); let at = "login";
  p.on("console", (m) => m.type() === "error" && bad.push(`${v.who} ${at}: ${m.text().slice(0, 160)}`)); p.on("pageerror", (e) => bad.push(`${v.who} ${at}: ${e.message.slice(0, 160)}`)); p.on("response", (r) => r.status() >= 500 && bad.push(`${v.who} ${at}: HTTP ${r.status()}`));
  try {
    await p.goto(`${URL_}/login`); await p.fill("#email", v.who); await p.fill("#password", v.pw); await p.click('button[type="submit"]'); await p.waitForURL((u) => u.pathname !== "/login", { timeout: 20000 });
    for (const path of v.routes) { at = path; where = `${v.who} ${path}`; const t = Date.now(); await p.goto(URL_ + path, { waitUntil: "load", timeout: 20000 }); await p.locator("main h1:visible, main h2:visible, main h3:visible").first().waitFor({ timeout: 10000 }); await p.locator("main [role=status][aria-label^=Loading]").first().waitFor({ state: "detached", timeout: 10000 }); if (new URL(p.url()).pathname !== path) bad.push(`${v.who}: ${path} went to ${new URL(p.url()).pathname}`); if (await p.getByText("did not load.").count()) bad.push(`${v.who} ${path}: error screen`); const ms = Date.now() - t; if (ms > slowest[1]) slowest = [path, ms]; n++; }
  } catch (e) { bad.push(`${v.who} ${at}: ${String(e.message).split("\n")[0]}`); }
  await ctx.close(); say(`  ${v.role}: ${v.who}`);
}
await b.close(); clearTimeout(watchdog); say(`Warmed ${n} pages.`);
if (bad.length) { console.error(bad.join("\n")); fail(`${bad.length} problem${bad.length === 1 ? "" : "s"} found while warming up.`); }
const line = (who, label) => `  ${label.padEnd(22)} ${who.padEnd(40)} ${logins[who] ?? "(your password)"}`;
console.log(`\n${"=".repeat(78)}\n  READY    ${URL_}\n${"=".repeat(78)}\n${[["l.venkataraman@indusdemo.test", "Counsellor"], ["aniruddh.kulkarni@indusdemo.test", "Student, Grade 11"], ["saanvi.krishnamurthy@indusdemo.test", "Student, mid-way"], ["dhruv.nambiar@indusdemo.test", "Student, submitted"], ["parent.kulkarni@indusdemo.test", "Parent"], ["epicenter.admin@indusdemo.test", "Epicenter admin"]].map(([w, l]) => line(w, l)).join("\n")}\n\n  Leave this window open. Ctrl+C stops the demo.\n`);
