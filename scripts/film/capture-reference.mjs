// Launch film, Step 0: screenshot the real platform (source of truth for every scene's look).
// Usage: node scripts/film/capture-reference.mjs [baseUrl]   (default http://localhost:3101, a `pnpm demo` server)
// Read-only for the demo accounts. Anything that writes (Add to my plan, Request mentoring,
// Approve) runs as the published test accounts, so the live demo click-path stays untouched.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const BASE = process.argv[2] ?? "http://localhost:3101";
const OUT = join(root, "film-out/reference");
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(join(root, "tests/e2e/package.json"))("@playwright/test");
const logins = JSON.parse(readFileSync(join(root, ".demo-logins.json"), "utf8"));
const TEST_PW = "Test-Passw0rd!";
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const shots = [];
const settle = async (p) => {
  await p.waitForLoadState("load");
  await p.locator("main [role=status][aria-label^=Loading]").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(900);
};
async function shot(p, role, screen, w, note) {
  const file = `${role}-${screen}-${w}.png`;
  await p.screenshot({ path: join(OUT, file), fullPage: true });
  shots.push({ file, role, screen, w, url: new URL(p.url()).pathname + new URL(p.url()).search, note });
  console.log("  ✓", file);
}
async function login(p, email, pw) {
  await p.goto(`${BASE}/login`); await p.fill("#email", email); await p.fill("#password", pw);
  await p.click('button[type="submit"]'); await p.waitForURL((u) => u.pathname !== "/login", { timeout: 30000 });
  // First-visit tours and welcome sequences would cover the screen.
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/tour|welcome/i.test(k)) localStorage.setItem(k, "1"); }).catch(() => {});
}
async function go(p, path) { await p.goto(BASE + path, { waitUntil: "load", timeout: 30000 }); await settle(p); await dismissOverlays(p); }
async function dismissOverlays(p) {
  for (const name of [/^skip/i, /^close tour/i, /^got it/i, /^not now/i]) {
    const b = p.getByRole("button", { name }).first();
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await p.waitForTimeout(400); }
  }
}
const step = async (label, fn) => { if (ONLY && !ONLY.test(label)) return; try { await fn(); } catch (e) { console.log(`  ✗ ${label}: ${String(e.message).split("\n")[0]}`); } };

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
for (const [w, opts] of Object.entries(VIEWPORTS)) {
  console.log(`\n== ${w}`);
  const ctx = async (email, pw) => { const c = await browser.newContext({ ...opts, permissions: ["microphone"], locale: "en-GB", timezoneId: "Asia/Kolkata" }); const p = await c.newPage(); await login(p, email, pw); return { c, p }; };

  // Counsellor: Lakshmi (read only)
  await step("counsellor", async () => {
    const { c, p } = await ctx("l.venkataraman@indusdemo.test", logins["l.venkataraman@indusdemo.test"]);
    await go(p, "/counsellor/dashboard"); await shot(p, "counsellor", "dashboard", w, "Good day, Lakshmi + widgets");
    await go(p, "/counsellor/opportunities"); await shot(p, "counsellor", "opportunities-review", w, "AI-discovered opportunities awaiting Approve");
    await go(p, "/counsellor/graduates"); await shot(p, "counsellor", "graduates-archive", w, "Graduates Archive list");
    const g = p.locator("main a[href^='/counsellor/graduates/']").filter({ hasText: /Aarnav/ }).first();
    if (await g.count()) { await g.click(); await settle(p); await shot(p, "counsellor", "graduates-aarnav", w, "Aarnav's archive entry"); }
    await go(p, "/counsellor/students"); await shot(p, "counsellor", "students", w);
    const a = p.locator("main a[href^='/counsellor/students/']").filter({ hasText: /Aniruddh/ }).first();
    const href = await a.getAttribute("href");
    if (href) { const id = href.split("/")[3]; await go(p, `/counsellor/students/${id}/notes`); await shot(p, "counsellor", "student-notes", w, "Aniruddh's notes (counsellor)"); }
    await c.close();
  });

  // Student: Aniruddh (read only; recording is discarded, never sent)
  await step("student", async () => {
    const { c, p } = await ctx("aniruddh.kulkarni@indusdemo.test", logins["aniruddh.kulkarni@indusdemo.test"]);
    await go(p, "/student/home"); await shot(p, "student", "home", w);
    await go(p, "/student/notes"); await shot(p, "student", "notes-idle", w, "Notes with Record meeting, saved AI notes below");
    await p.getByRole("button", { name: "Record meeting" }).click(); await p.waitForTimeout(600);
    await shot(p, "student", "notes-consent", w, "Before you record dialog");
    await p.getByRole("button", { name: /told my counsellor/ }).click();
    await p.getByText("Stop and summarise").waitFor({ timeout: 10000 }); await p.waitForTimeout(3200);
    await shot(p, "student", "notes-recording", w, "Recording state (fake mic). Discarded, never sent to Gemini");
    await p.getByRole("button", { name: "Discard" }).click(); await p.waitForTimeout(500);
    await go(p, "/student/assessments"); await shot(p, "student", "compass", w, "Compass: scores + Who you are");
    await go(p, "/student/universities"); await shot(p, "student", "universities", w);
    await p.getByRole("button", { name: "Find my best matches" }).click(); await settle(p);
    await shot(p, "student", "universities-matches", w, "After Find my best matches");
    const ucl = p.locator("main a[href^='/student/universities/']").filter({ hasText: /University College London|UCL/ }).first();
    const uhref = await ucl.getAttribute("href");
    await go(p, uhref.split("?")[0]); await shot(p, "student", "ucl-overview", w, "UCL Overview");
    await go(p, `${uhref.split("?")[0]}?tab=costs`); await shot(p, "student", "ucl-costs", w, "UCL Costs");
    await go(p, "/student/builder"); await shot(p, "student", "builder-plan", w, "Profile Builder: My plan (IB-linked items)");
    await go(p, "/student/builder/browse"); await shot(p, "student", "builder-browse", w);
    await p.getByRole("textbox", { name: "Search opportunities" }).fill("economics research"); await p.waitForTimeout(900);
    await shot(p, "student", "builder-search", w, "Search: economics research");
    await go(p, "/student/roadmap"); await shot(p, "student", "roadmap", w);
    await go(p, "/student/alumni"); await shot(p, "student", "alumni", w, "Alumni Network directory");
    const al = p.locator("main a[href^='/student/alumni/']").filter({ hasText: /Aarnav/ }).first();
    await go(p, (await al.getAttribute("href"))); await shot(p, "student", "alumni-aarnav", w, "Aarnav's alumni profile");
    await c.close();
  });

  // Student, writes: the published test student (s13), never a demo student.
  await step("student-writes", async () => {
    const { c, p } = await ctx("s13-student@epicenter-test.dev", TEST_PW);
    await go(p, "/student/builder/browse");
    await p.getByRole("textbox", { name: "Search opportunities" }).fill("economics"); await p.waitForTimeout(900);
    const add = p.getByRole("button", { name: /^Add to my plan/ }).first();
    await add.click();
    const toast = p.getByText(/Added to your roadmap/).first(); await toast.waitFor({ timeout: 15000 }); await p.waitForTimeout(500);
    await shot(p, "student", "builder-added-toast", w, "Toast after Add to my plan (test student)");
    await go(p, "/student/roadmap"); await shot(p, "student", "roadmap-added", w, "Roadmap with the added item (test student)");
    await go(p, "/student/alumni");
    const al = p.locator("main a[href^='/student/alumni/']").filter({ hasText: /Aarnav/ }).first();
    await go(p, (await al.getAttribute("href")));
    const req = p.getByRole("button", { name: /Request mentoring|Requested|Approved/ }).first();
    if (/Request mentoring/.test(await req.innerText())) {
      await req.click(); await p.waitForTimeout(600); await shot(p, "student", "alumni-request-dialog", w, "Request mentoring dialog (test student)");
      const d = p.getByRole("dialog"); const ta = d.locator("textarea").first(); if (await ta.count()) await ta.fill("I'd love to hear how you chose Political Science at UCL.");
      await d.getByRole("button", { name: /send|request/i }).last().click(); await p.waitForTimeout(1500); await settle(p);
    }
    await shot(p, "student", "alumni-requested", w, "Requested state (test student)");
    await c.close();
  });

  // Counsellor, writes: the published test counsellor, approving one AI-discovered opportunity.
  await step("counsellor-writes", async () => {
    const { c, p } = await ctx("rls-counsellor1@epicenter-test.dev", TEST_PW);
    await go(p, "/counsellor/opportunities"); await shot(p, "counsellor", "opportunities-review-test", w, "Review queue (test counsellor)");
    const ap = p.getByRole("button", { name: /^Approve/ }).first();
    if (await ap.count()) { await ap.scrollIntoViewIfNeeded(); await ap.click(); await p.getByText(/^Approved\./).first().waitFor({ timeout: 15000 }); await shot(p, "counsellor", "opportunities-approved", w, "After Approve (test counsellor)"); }
    await c.close();
  });

  // Parent (read only)
  await step("parent", async () => {
    const { c, p } = await ctx("parent.kulkarni@indusdemo.test", logins["parent.kulkarni@indusdemo.test"]);
    for (const [path, s] of [["/parent", "dashboard"], ["/parent/profile", "profile"], ["/parent/compass", "compass"], ["/parent/notes", "notes"]]) { await go(p, path); await shot(p, "parent", s, w); }
    await c.close();
  });
}
await browser.close();

const idx = join(OUT, "README.md");
const prev = existsSync(idx) && ONLY ? readFileSync(idx, "utf8") : "";
const rows = shots.map((s) => `| \`${s.file}\` | ${s.role} | ${s.screen} | ${s.w} | \`${s.url}\` | ${s.note ?? ""} |`).join("\n");
writeFileSync(idx, prev ? `${prev.trimEnd()}\n${rows}\n` : `# Reference screenshots (Step 0)\n\nCaptured from a \`pnpm demo\` production build (${BASE}) on ${new Date().toISOString().slice(0, 10)} by \`scripts/film/capture-reference.mjs\`. Phone: 390×844 @3x. Desktop: 1440×900 @2x. Full-page captures.\n\nDemo accounts are read only. Steps that write data used the published test accounts (marked "test"), so the live demo click-path is untouched.\n\n| File | Role | Screen | Width | Route | Note |\n|---|---|---|---|---|---|\n${rows}\n`);
console.log(`\n${shots.length} screenshots → ${OUT}`);
