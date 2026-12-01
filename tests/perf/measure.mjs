// node tests/perf/measure.mjs <label> [runs]   against a production server on :3100
// started with EPICENTER_QUERY_LOG=/path. Writes tests/perf/results/<label>.json.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ROLES, PW } from "./routes.mjs";
import { linkParent } from "./fixtures.mjs";
const require = createRequire(new URL("../e2e/package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const [label = "run", runs = "3"] = process.argv.slice(2); const N = Number(runs); const U = process.env.BASE ?? "http://localhost:3100"; const LOG = process.env.EPICENTER_QUERY_LOG;
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? Math.round(s[Math.floor(s.length / 2)] * 1000) / 1000 : null; };
const queries = (from) => (LOG && existsSync(LOG) ? readFileSync(LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((q) => q.t >= from) : []);
/** Longest chain of requests that could not have overlapped: the waterfall depth. */
const depth = (qs) => { let d = 0, end = -1; for (const q of [...qs].sort((a, b) => a.t + a.ms - b.t - b.ms)) if (q.t >= end - 3) { d++; end = q.t + q.ms; } return d; };
const INIT = () => { window.__cls = 0; window.__lcp = 0; window.__inp = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__inp = Math.max(window.__inp, e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true }); };
const unlink = await linkParent();
const b = await chromium.launch(); const out = { label, at: new Date().toISOString(), runs: N, roles: {}, errors: {} };
for (const [role, r] of Object.entries(ROLES)) {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(role)) continue;
  const login = [], ttfbLogin = []; const rows = Object.fromEntries(r.routes.map((x) => [x, { ttfb: [], lcp: [], cls: [], inp: [], q: [], depth: [], sk: [], tr: [] }])); const errs = new Set();
  for (let n = 0; n < N; n++) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await p.addInitScript(INIT);
    p.on("console", (m) => ["error", "warning"].includes(m.type()) && errs.add(`${m.type()}: ${m.text().slice(0, 160)}`)); p.on("pageerror", (e) => errs.add(`pageerror: ${e.message.slice(0, 160)}`));
    p.on("response", (x) => x.status() >= 400 && errs.add(`HTTP ${x.status()} ${new URL(x.url()).pathname}`));
    await p.goto(U + "/login"); await p.fill("#email", r.email); await p.fill("#password", PW); await p.waitForTimeout(400);
    const t0 = Date.now(); await p.click('button[type="submit"]'); await p.waitForURL(`**${r.home}`, { timeout: 60000, waitUntil: "commit" }); await p.locator("main h1:visible, main h2:visible").first().waitFor({ timeout: 60000 }); login.push(Date.now() - t0);
    for (const path of r.routes) {
      const from = Date.now(); await p.goto(U + path, { waitUntil: "load" }); await p.locator("main h1:visible, main h2:visible, main h3:visible").first().waitFor({ timeout: 60000 }).catch(() => {}); await p.waitForTimeout(700);
      const m = await p.evaluate(() => ({ ttfb: performance.getEntriesByType("navigation")[0].responseStart, lcp: window.__lcp, cls: window.__cls })); const x = rows[path];
      x.ttfb.push(m.ttfb); x.lcp.push(m.lcp); x.cls.push(m.cls); const qs = queries(from); x.q.push(qs.length); x.depth.push(depth(qs));
    }
    // Client transitions: click a real nav link and time the first visual response and the real content.
    const nav = async (path) => { const link = p.locator(`nav a[href="${path}"]`).first(); if (!(await link.count())) return; await p.evaluate(() => { window.__inp = 0; });
      // A real mouse click: scripted a.click() is not an interaction, so INP would always read 0.
      const timed = p.evaluate(async (path) => { const a = document.querySelector(`nav a[href="${path}"]`); const main = document.querySelector("main"); const before = main.innerHTML; let t0 = 0, first = 0; a.addEventListener("click", () => { t0 = performance.now(); }, { once: true, capture: true });
        return await new Promise((ok) => { const tick = () => { if (!t0) return void requestAnimationFrame(tick); const now = performance.now() - t0; const m = document.querySelector("main"); const changed = m && m.innerHTML !== before; if (changed && !first) first = now; const real = location.pathname === path && m && [...m.querySelectorAll("h1,h2,h3")].some((h) => h.offsetParent) && !m.querySelector('[data-skeleton]') && !m.querySelector(".animate-pulse"); if ((changed && real) || now > 20000) ok({ sk: first, tr: now }); else requestAnimationFrame(tick); }; tick(); }); }, path); await link.click({ noWaitAfter: true }); const res = await timed; rows[path].sk.push(res.sk); rows[path].tr.push(res.tr); await p.waitForTimeout(250); rows[path].inp.push(await p.evaluate(() => window.__inp || 16)); /* under 16 ms is below the browser's reporting floor */ };
    if (r.routes.length > 1) { await p.goto(U + r.home); await p.waitForTimeout(1500); for (const path of r.routes) { if (path === r.home) continue; if (path.startsWith("/counsellor/students/") && !(await p.locator(`nav a[href="${path}"]`).count())) { await p.goto(U + r.routes.find((y) => /students\/[0-9a-f-]{36}$/.test(y)) + (/[0-9a-f-]{36}$/.test(path) ? "/roadmap" : "")); await p.waitForTimeout(1200); } await nav(path); } }
    await ctx.close();
  }
  out.roles[role] = { loginMs: med(login), routes: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k.replace(/[0-9a-f-]{36}/, ":id"), Object.fromEntries(Object.entries(v).map(([a, z]) => [a, med(z)]))])) };
  out.errors[role] = [...errs];
  console.log(`\n## ${role}: login to dashboard ${out.roles[role].loginMs} ms`); console.log("route".padEnd(44), "ttfb   lcp   cls    q depth | skeleton content");
  for (const [k, v] of Object.entries(out.roles[role].routes)) console.log(k.padEnd(44), String(Math.round(v.ttfb)).padStart(4), String(Math.round(v.lcp)).padStart(6), String(v.cls).padStart(6), String(v.q).padStart(3), String(v.depth).padStart(4), "  |", v.sk == null ? "-" : Math.round(v.sk), v.tr == null ? "-" : Math.round(v.tr)); if (errs.size) console.log("errors:", [...errs].join("\n  "));
}
await b.close(); await unlink(); mkdirSync(new URL("./results/", import.meta.url), { recursive: true }); writeFileSync(new URL(`./results/${label}.json`, import.meta.url), JSON.stringify(out, null, 1) + "\n");
