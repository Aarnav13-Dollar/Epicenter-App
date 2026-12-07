// Demo Day Pitch Video, Step 0: capture the real workflows of the Shot sheet at 1920×1080 @2x.
// Usage: node scripts/film/dd-capture.mjs [baseUrl]   (default http://localhost:3101, a `pnpm demo` server)
//   ONLY=09,11 limits the flows.
// Writes film-out/demo-day/reference/<scene>-<step>.png (viewport stills, light theme) and one
// real-time recording per flow, film-out/demo-day/reference/video/<scene>.webm (timing reference).
//
// Guardrails:
// - Demo accounts (counsellor, Aniruddh, the parent) are READ ONLY: nothing is saved, no AI button is
//   pressed (typing into a composer writes nothing). Steps that write (tick a task with evidence,
//   confirm it, request mentoring) run as the published e2e test accounts on the dev project, as the
//   e2e suite does, so the live demo click-path is untouched.
// - No real counsellor name on any capture: a MutationObserver swaps the demo counsellor's name for the
//   film-only one (components/film/dd/cast.ts) before first paint and on every change.
// - No live AI: nothing that calls Gemini is clicked. LinkedIn links are hidden.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const BASE = process.argv[2] ?? "http://localhost:3101";
const OUT = join(root, "film-out/demo-day/reference");
const VID = join(OUT, "video");
mkdirSync(VID, { recursive: true });
const req = createRequire(join(root, "tests/e2e/package.json"));
const { chromium } = req("@playwright/test");
const { createClient } = req("@supabase/supabase-js");
const logins = JSON.parse(readFileSync(join(root, ".demo-logins.json"), "utf8"));
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;

// Read-only parse of the app's env for the anon client the e2e suite uses (never written).
const env = Object.fromEntries(readFileSync(join(root, "apps/web/.env.local"), "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));

const TEST = { pw: "Test-Passw0rd!", counsellor: "rls-counsellor1@epicenter-test.dev", student: "demo-student1@epicenter-test.dev", studentId: "60000000-0000-0000-0000-000000000001" };
const DEMO = { counsellor: "l.venkataraman@indusdemo.test", student: "aniruddh.kulkarni@indusdemo.test", parent: "parent.kulkarni@indusdemo.test" };
// Film-only cast (mirrors apps/web/components/film/dd/cast.ts).
const SCRUB = [["Lakshmi Venkataraman", "Juniper Rao"], ["l.venkataraman@indusdemo.test", "j.rao@indusdemo.test"], ["Venkataraman", "Rao"], ["Lakshmi", "Juniper"], ["Ms Dsouza", "Ms Rivera"]];

const SETTINGS = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: "light", locale: "en-GB", timezoneId: "Asia/Kolkata" };
const HIDE = "nextjs-portal,[data-nextjs-toast],#sentry-feedback,[data-sentry-test]{display:none!important}a[href*='linkedin.com']{display:none!important}";

const browser = await chromium.launch();
const log = []; const broken = [];

async function context(scene, email, pw) {
  const c = await browser.newContext({ ...SETTINGS, recordVideo: { dir: join(VID, `.tmp-${scene}`), size: { width: 1920, height: 1080 } } });
  await c.addInitScript(({ scrub, hide }) => {
    const swap = (n) => { let v = n.nodeValue; for (const [a, b] of scrub) v = v.split(a).join(b); if (v !== n.nodeValue) n.nodeValue = v; };
    const walk = (root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) swap(w.currentNode); };
    const fix = () => { walk(document.body); for (const el of document.querySelectorAll("input,textarea")) for (const [a, b] of scrub) if (el.value.includes(a)) el.value = el.value.split(a).join(b); };
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style"); s.textContent = hide; document.head.append(s);
      fix(); new MutationObserver(fix).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    try { for (const k of Object.keys(localStorage)) if (/tour|welcome/i.test(k)) localStorage.setItem(k, "1"); } catch {}
  }, { scrub: SCRUB, hide: HIDE });
  const p = await c.newPage();
  await p.goto(`${BASE}/login`); await p.fill("#email", email); await p.fill("#password", pw);
  await p.click('button[type="submit"]'); await p.waitForURL((u) => u.pathname !== "/login", { timeout: 30000 });
  return { c, p };
}
async function done(scene, c, p) {
  const v = p.video(); await c.close();
  if (v) { const src = await v.path(); renameSync(src, join(VID, `${scene}.webm`)); rmSync(join(VID, `.tmp-${scene}`), { recursive: true, force: true }); }
}
const settle = async (p) => {
  await p.waitForLoadState("load");
  await p.locator("main [role=status][aria-label^=Loading]").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
  for (const name of [/^skip/i, /^close tour/i, /^got it/i, /^not now/i]) {
    const b = p.getByRole("button", { name }).first();
    if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await p.waitForTimeout(400); }
  }
};
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: "load", timeout: 45000 }); await settle(p); };
async function shot(p, scene, step, note) {
  const file = `${scene}-${step}.png`;
  await p.screenshot({ path: join(OUT, file) });
  log.push({ file, url: new URL(p.url()).pathname, note }); console.log("  ✓", file);
}
// Human-speed cursor for the recordings: ~0.7 s per move.
async function glide(p, loc) { const b = await loc.boundingBox(); if (!b) return; await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 24 }); await p.waitForTimeout(500); }
async function flow(scene, title, fn) {
  if (ONLY && !ONLY.includes(scene)) return;
  console.log(`\n== ${scene} ${title}`);
  try { await fn(); } catch (e) { const m = String(e.message).split("\n")[0]; broken.push(`${scene} ${title}: ${m}`); console.log(`  ✗ ${m}`); }
}

// 09 Dashboard: counsellor lands on Home, caseload, today's meetings, then the review queue.
await flow("09", "Dashboard", async () => {
  const { c, p } = await context("09", DEMO.counsellor, logins[DEMO.counsellor]);
  await go(p, "/counsellor/dashboard"); await shot(p, "09", "1-home", "Home on landing");
  const today = p.getByRole("heading", { name: "Today", exact: true }).first();
  await glide(p, today); await shot(p, "09", "2-today", "Today's meetings card");
  const review = p.getByRole("heading", { name: "Awaiting your review" }).first();
  await review.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await glide(p, review);
  await shot(p, "09", "3-review", "Awaiting your review (the app's 'Pending review' queue)");
  await p.waitForTimeout(1500); await done("09", c, p);
});

// 10 Profile + notes: grid → student → Overview scroll → Meeting Notes → rough note typed (never saved).
await flow("10", "Profile + notes", async () => {
  const { c, p } = await context("10", DEMO.counsellor, logins[DEMO.counsellor]);
  await go(p, "/counsellor/students"); await shot(p, "10", "1-grid", "Students grid");
  const card = p.locator("main a[href^='/counsellor/students/']").filter({ hasText: /Aniruddh/ }).first();
  await glide(p, card); await card.click(); await p.waitForURL(/students\/[^/]+$/); await settle(p);
  await shot(p, "10", "2-overview", "Overview top");
  await p.mouse.wheel(0, 700); await p.waitForTimeout(900); await shot(p, "10", "3-overview-scroll", "Overview: extracurriculars, tests");
  await p.mouse.wheel(0, 700); await p.waitForTimeout(900); await shot(p, "10", "4-overview-scroll2", "Overview: grades, achievements");
  const notesTab = p.getByRole("link", { name: "Meeting Notes" }).first();
  await p.mouse.wheel(0, -3000); await p.waitForTimeout(600); await glide(p, notesTab); await notesTab.click(); await p.waitForURL(/\/notes$/); await settle(p);
  await shot(p, "10", "5-notes", "Meeting Notes tab");
  const box = p.locator("main textarea").first();
  if (await box.count()) {
    await glide(p, box); await box.click();
    await box.pressSequentially("met A - econ EE topic ok, wants LSE + UCL, PSAT retake?? send summer list", { delay: 70 });
    await p.waitForTimeout(600); await shot(p, "10", "6-rough-note", "Rough note typed (not saved, no clean-up pressed)");
    const clean = p.getByRole("button", { name: /clean up/i }).first();
    if (await clean.count()) { await glide(p, clean); await shot(p, "10", "7-cleanup-button", "Clean-up button (hovered, never pressed: no live AI)"); }
    await box.fill(""); // leave nothing behind
  } else broken.push("10: no note composer textarea on Meeting Notes");
  const badge = p.getByText(/AI-assisted/i).first();
  if (await badge.count()) { await badge.scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await shot(p, "10", "8-saved-ai-note", "A saved note with the AI-assisted badge"); }
  else console.log("  · no saved AI-assisted note visible for this student");
  await done("10", c, p);
});

// 11 Roadmap: test student ticks a task with evidence → Pending review; test counsellor confirms → Complete.
await flow("11", "Roadmap tick-then-confirm", async () => {
  const counsellorDb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: authErr } = await counsellorDb.auth.signInWithPassword({ email: TEST.counsellor, password: TEST.pw }); if (authErr) throw authErr;
  const title = "Upload your predicted grades letter";
  await counsellorDb.from("tasks").delete().eq("student_id", TEST.studentId).eq("title", title); // re-runnable
  const { error } = await counsellorDb.from("tasks").insert({ student_id: TEST.studentId, title, category: "documents_admin", assignee: "student", status: "not_started" });
  if (error) throw error;
  const evidence = join(root, "tests/e2e/support/fixtures/evidence.png");
  { const { c, p } = await context("11-student", TEST.student, TEST.pw);
    await go(p, "/student/roadmap");
    const row = p.locator("li", { hasText: title }).first(); await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
    await shot(p, "11", "1-student-roadmap", "Student roadmap, task To do (test student)");
    const mark = row.getByRole("button", { name: "Mark done" }); await glide(p, mark); await mark.click();
    const dialog = p.getByRole("dialog"); await dialog.waitFor(); await p.waitForTimeout(600);
    await dialog.locator('input[name="evidence"]').setInputFiles(evidence); await p.waitForTimeout(900);
    await shot(p, "11", "2-evidence-dialog", "Mark done dialog with evidence attached");
    const submit = dialog.getByRole("button", { name: "Submit for review" }); await glide(p, submit); await submit.click();
    await dialog.waitFor({ state: "hidden" }); await row.getByText("Waiting for counsellor review").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await shot(p, "11", "3-pending-review", "Status: Waiting for counsellor review, evidence thumbnail");
    await done("11-student", c, p); }
  { const { c, p } = await context("11-counsellor", TEST.counsellor, TEST.pw);
    await go(p, `/counsellor/students/${TEST.studentId}/roadmap`);
    const row = p.locator("li", { hasText: title }).first(); await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
    await shot(p, "11", "4-counsellor-awaiting", "Counsellor roadmap: Awaiting your review (test counsellor)");
    const confirm = row.getByRole("button", { name: "Confirm" }); await glide(p, confirm); await shot(p, "11", "5-confirm-hover", "Cursor on Confirm");
    await confirm.click(); await row.getByText("Complete", { exact: true }).waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await shot(p, "11", "6-complete", "Status: Complete");
    await done("11-counsellor", c, p); }
});

// 12 Universities: grid of 30 → Find my best matches (the app's 'Recommended') → UCL → Why this fits you.
await flow("12", "Universities", async () => {
  const { c, p } = await context("12", DEMO.student, logins[DEMO.student]);
  await go(p, "/student/universities"); await shot(p, "12", "1-grid", "Universities grid (30)");
  const chip = p.getByRole("button", { name: "Find my best matches" }).first();
  await glide(p, chip); await chip.click(); await p.waitForTimeout(2500); await settle(p);
  await shot(p, "12", "2-best-matches", "After Find my best matches (read-only filter)");
  const ucl = p.locator("main a[href^='/student/universities/']").filter({ hasText: /^UCL/ }).first();
  await ucl.scrollIntoViewIfNeeded(); await glide(p, ucl); await ucl.click(); await p.waitForURL(/universities\/[^/]+$/); await settle(p);
  await shot(p, "12", "3-ucl", "UCL detail");
  const why = p.getByText("Why this fits you").first(); await why.scrollIntoViewIfNeeded(); await p.mouse.wheel(0, 250); await p.waitForTimeout(900);
  await shot(p, "12", "4-why-this-fits", "Why this fits you: reasons from the whole profile");
  await p.mouse.wheel(0, 350); await p.waitForTimeout(900); await shot(p, "12", "5-reasons", "More reasons");
  await done("12", c, p);
});

// 13 Alumni: centred grid → scroll → one (demo) alumnus → Request mentoring (the app's 'Connect').
await flow("13", "Alumni network", async () => {
  { const { c, p } = await context("13", DEMO.student, logins[DEMO.student]);
    await go(p, "/student/alumni"); await shot(p, "13", "1-grid", "Alumni Network grid");
    await p.mouse.wheel(0, 600); await p.waitForTimeout(1000); await shot(p, "13", "2-scroll", "Scrolled network");
    await p.mouse.wheel(0, -600); await p.waitForTimeout(600);
    const one = p.locator("main a[href^='/student/alumni/']").filter({ hasText: /Ishita Raghunathan/ }).first();
    await glide(p, one); await one.click(); await p.waitForURL(/alumni\/[^/]+$/); await settle(p);
    await shot(p, "13", "3-profile", "Alumnus profile (demo alumna, LinkedIn hidden)");
    const reqBtn = p.getByRole("button", { name: /Request mentoring/ }).first(); await glide(p, reqBtn);
    await shot(p, "13", "4-request-hover", "Cursor on Request mentoring (not pressed on the demo student)");
    await done("13", c, p); }
  { const { c, p } = await context("13-test", TEST.student, TEST.pw);
    await go(p, "/student/alumni");
    await p.locator("main a[href^='/student/alumni/']").filter({ hasText: /Ishita Raghunathan/ }).first().click(); await p.waitForURL(/alumni\/[^/]+$/); await settle(p);
    const reqBtn = p.getByRole("button", { name: /Request mentoring|Requested/ }).first();
    if (/Request mentoring/.test(await reqBtn.innerText())) {
      await glide(p, reqBtn); await reqBtn.click(); await p.waitForTimeout(800);
      await shot(p, "13", "5-request-dialog", "Request mentoring dialog (test student)");
      const send = p.getByRole("dialog").getByRole("button", { name: /send|request/i }).last();
      if (await send.count()) { await glide(p, send); await send.click(); await p.waitForTimeout(1800); }
    }
    await shot(p, "13", "6-requested", "Requested state (test student)");
    await done("13-test", c, p); }
});

// 14 Graduates Archive (re-scoped with the PO: no class filter or outcomes view exists in the app).
await flow("14", "Graduates Archive", async () => {
  const { c, p } = await context("14", DEMO.counsellor, logins[DEMO.counsellor]);
  await go(p, "/counsellor/graduates"); await shot(p, "14", "1-archive", "Graduates Archive list");
  const g = p.locator("main a[href^='/counsellor/graduates/']").first(); await glide(p, g); await g.click();
  await p.waitForURL(/graduates\/[^/]+$/); await settle(p); await shot(p, "14", "2-record", "Graduate record: class, course, university");
  await p.waitForTimeout(1500); await done("14", c, p);
});

// 15 Parent view: the parent dashboard and its four items.
await flow("15", "Parent view", async () => {
  const { c, p } = await context("15", DEMO.parent, logins[DEMO.parent]);
  await go(p, "/parent"); await shot(p, "15", "1-dashboard", "Parent dashboard");
  let i = 2;
  for (const name of ["Who Aniruddh is", "Latest notes from the counsellor", "Upcoming meetings", "Assessment scores"]) {
    const h = p.getByRole("heading", { name }).first();
    if (!(await h.count())) { broken.push(`15: parent dashboard has no "${name}" section`); continue; }
    await h.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await glide(p, h);
    await shot(p, "15", `${i++}-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`, name);
  }
  const nav = await p.evaluate(() => [...document.querySelectorAll("nav a, aside a")].map((a) => a.textContent.trim()).filter(Boolean));
  log.push({ file: "(nav)", url: "/parent", note: `Parent nav: ${nav.join(" · ")}` });
  await done("15", c, p);
});

await browser.close();
const idx = join(OUT, "README.md");
const rows = log.map((r) => `| ${r.file} | ${r.url} | ${r.note ?? ""} |`).join("\n");
writeFileSync(idx, `# Demo Day: Step 0 reference captures\n\nCaptured ${new Date().toISOString().slice(0, 10)} from ${BASE} by \`scripts/film/dd-capture.mjs\`. 1920×1080 @2x, light theme, viewport stills; real-time recordings per flow in \`video/\`. The demo counsellor's name is swapped for the film-only name on every capture. Demo accounts read only; writes (11, 13) ran as the e2e test accounts.\n\n| File | Route | Note |\n|---|---|---|\n${rows}\n\n${broken.length ? `## Problems\n\n${broken.map((b) => `- ${b}`).join("\n")}\n` : "No broken flows.\n"}`);
console.log(`\n${broken.length ? "PROBLEMS:\n" + broken.join("\n") : "All flows captured."}`);
process.exit(0);
