// Launch film, Step 0 follow-up: builds the two reference states the first pass could not find,
// through the real app UI, then screenshots them like capture-reference.mjs.
//  1. Aarnav Agrawal in Lakshmi's Graduates Archive (PO request, 6 Dec 2026). Consent recorded
//     in person; no brief yet (the film uses a placeholder until the Graduate Brief exists).
//  2. A counsellor approving an AI roadmap draft. Run as the published test counsellor on the test
//     student, because the live demo click-path (DEMO_SCRIPT_STAGE15 step 6) does this on Aniruddh.
//     Drafting may call Gemini in the background (the app's own behaviour); the film never does.
// Usage: node scripts/film/capture-missing.mjs [baseUrl]   (default http://localhost:3101)
import { createRequire } from "node:module";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const BASE = process.argv[2] ?? "http://localhost:3101";
const OUT = join(root, "film-out/reference");
const { chromium } = createRequire(join(root, "tests/e2e/package.json"))("@playwright/test");
const logins = JSON.parse(readFileSync(join(root, ".demo-logins.json"), "utf8"));
const S13 = "13000000-0000-0000-0000-000000000001";
const VIEWPORTS = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } };
const rows = [];

const settle = async (p) => { await p.waitForLoadState("load"); await p.locator("main [role=status][aria-label^=Loading]").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900); };
async function login(p, email, pw) { await p.goto(`${BASE}/login`); await p.fill("#email", email); await p.fill("#password", pw); await p.click('button[type="submit"]'); await p.waitForURL((u) => u.pathname !== "/login", { timeout: 30000 }); }
async function shot(p, role, screen, w, note, fullPage = true) {
  const file = `${role}-${screen}-${w}.png`; await p.screenshot({ path: join(OUT, file), fullPage });
  rows.push(`| \`${file}\` | ${role} | ${screen} | ${w} | \`${new URL(p.url()).pathname}\` | ${note} |`); console.log("  ✓", file);
}
const browser = await chromium.launch();
const open = async (w, email, pw) => { const c = await browser.newContext({ ...VIEWPORTS[w], locale: "en-GB", timezoneId: "Asia/Kolkata" }); const p = await c.newPage(); await login(p, email, pw); return { c, p }; };

// 1. Aarnav in the Graduates Archive (created once, then captured at both widths).
{
  const { c, p } = await open("desktop", "l.venkataraman@indusdemo.test", logins["l.venkataraman@indusdemo.test"]);
  await p.goto(`${BASE}/counsellor/graduates`); await settle(p);
  if (!(await p.getByText("Aarnav Agrawal").count())) {
    await p.getByRole("button", { name: "Add a graduate" }).click();
    const d = p.getByRole("dialog");
    await d.locator('[name="full_name"]').fill("Aarnav Agrawal");
    await d.locator('[name="graduation_year"]').fill("2026");
    await d.locator('[name="university"]').fill("UCL");
    await d.locator('[name="course"]').fill("Political Science");
    await d.locator('[name="consent_given"]').check();
    await d.locator('[name="consent_on"]').fill("2026-12-06");
    await d.locator('[name="consent_note"]').fill("In person");
    await d.getByRole("button", { name: "Save" }).click();
    await d.waitFor({ state: "detached", timeout: 20000 }); await p.getByText("Aarnav Agrawal").first().waitFor({ timeout: 20000 });
    console.log("  + Aarnav Agrawal added to the Graduates Archive");
  }
  await c.close();
}
for (const w of ["phone", "desktop"]) {
  const { c, p } = await open(w, "l.venkataraman@indusdemo.test", logins["l.venkataraman@indusdemo.test"]);
  await p.goto(`${BASE}/counsellor/graduates`); await settle(p); await shot(p, "counsellor", "graduates-archive-aarnav", w, "Archive with Aarnav's entry (added 6 Dec at the PO's request)");
  const link = p.locator("main a[href^='/counsellor/graduates/']").filter({ hasText: /Aarnav/ }).first();
  if (await link.count()) { await p.goto(BASE + (await link.getAttribute("href"))); await settle(p); await shot(p, "counsellor", "graduates-aarnav", w, "Aarnav's entry: no brief yet"); }
  await c.close();
}

// 2. Roadmap draft → Review and approve (test counsellor, test student).
for (const w of ["desktop", "phone"]) {
  const { c, p } = await open(w, "rls-counsellor1@epicenter-test.dev", "Test-Passw0rd!");
  await p.goto(`${BASE}/counsellor/students/${S13}/roadmap`); await settle(p);
  await shot(p, "counsellor", "roadmap-before", w, "Roadmap before the draft (test student)");
  if (!(await p.locator("#roadmap-draft").count())) {
    await p.getByRole("button", { name: "Help me generate a roadmap" }).click();
    await p.getByRole("dialog").locator("textarea").fill("Generate a roadmap for this student's summer");
    await p.getByRole("button", { name: "Draft it" }).click();
    await p.locator("#roadmap-draft").waitFor({ timeout: 60000 });
  }
  await p.waitForTimeout(1500);
  await p.locator("#roadmap-draft").scrollIntoViewIfNeeded();
  await shot(p, "counsellor", "roadmap-draft", w, "AI roadmap draft awaiting approval (test student)");
  await shot(p, "counsellor", "roadmap-draft-viewport", w, "Same, viewport only", false);
  if (w === "desktop") {
    await p.getByRole("button", { name: /Review and approve/ }).click(); await p.waitForTimeout(700);
    await shot(p, "counsellor", "roadmap-approve-dialog", w, "Review and approve dialog", false);
    await p.getByRole("dialog").getByRole("button", { name: /Approve and add/ }).click();
    await p.locator("#roadmap-draft").waitFor({ state: "detached", timeout: 30000 }).catch(() => {}); await settle(p);
    await shot(p, "counsellor", "roadmap-approved", w, "Roadmap after approving: tasks added (test student)");
  }
  await c.close();
}
await browser.close();
appendFileSync(join(OUT, "README.md"), `\n### Added 6 Dec by \`scripts/film/capture-missing.mjs\` (states built through the real UI)\n\n| File | Role | Screen | Width | Route | Note |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n`);
console.log(`\n${rows.length} screenshots added`);
