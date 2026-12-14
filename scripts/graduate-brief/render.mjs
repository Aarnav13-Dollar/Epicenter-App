// Renders the Graduate Brief for the one real archive record (Aarnav Agrawal)
// to an A4 PDF with Playwright: local fonts, local logo, no outside service.
//
//   node scripts/graduate-brief/render.mjs            render to scripts/graduate-brief/out/ (gitignored)
//   node scripts/graduate-brief/render.mjs --upload   also store it in the private graduate-briefs bucket
//
// --upload signs in as a counsellor and goes through RLS like the app does: the
// bucket is private, only staff of the school can write or read it, and a brief
// is readable only while the graduate's consent is on record. Never public.
// Counsellor login: GRAD_BRIEF_EMAIL / GRAD_BRIEF_PW, default the test counsellor.
// Idempotent: the object name is the hash of the rendered HTML, so a re-run
// with unchanged data reuses the stored file.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AARNAV } from "../../packages/db/seed/graduates/data.mjs";
import { briefHtml } from "./template.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url)); const out = join(root, "scripts/graduate-brief/out"); mkdirSync(out, { recursive: true });
const b64 = (p) => readFileSync(join(root, p)).toString("base64");
const fonts = Object.fromEntries([400, 500, 700].map((w) => [w, b64(`apps/web/app/fonts/Satoshi-${w}.woff2`)]));
const html = briefHtml(AARNAV, { fonts, mark: b64("brand/logo/epicenter-mark.svg") });
writeFileSync(join(out, "graduate-brief.html"), html);

const { chromium } = createRequire(join(root, "tests/e2e/package.json"))("@playwright/test");
const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" }); await page.emulateMedia({ media: "print" });
await page.evaluate(() => document.fonts.ready);
// Fail loudly rather than ship a fallback font or a clipped page.
const check = await page.evaluate(async () => {
  const faces = [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Satoshi").map((f) => `${f.weight}:${f.status}`);
  const pages = [...document.querySelectorAll(".page")].map((p, i) => {
    const box = p.getBoundingClientRect(); const bad = [];
    const footer = p.querySelector("footer")?.getBoundingClientRect();
    for (const el of p.querySelectorAll("*")) { if (el.tagName === "FOOTER" || el.closest("footer")) continue; const r = el.getBoundingClientRect(); if (r.width && (r.bottom > (footer ? footer.top : box.bottom) + 0.5 || r.right > box.right + 0.5)) bad.push(`${el.tagName}.${el.className} "${(el.textContent ?? "").trim().slice(0, 40)}"`); }
    return { page: i + 1, overflow: bad.slice(0, 3), scroll: p.scrollHeight > p.clientHeight + 1 };
  });
  return { faces, pages };
});
const problems = [...check.faces.filter((f) => !f.endsWith(":loaded")).map((f) => `font ${f}`), ...check.pages.filter((p) => p.overflow.length || p.scroll).map((p) => `page ${p.page} overflows: ${p.overflow.join("; ")}`)];
if (check.faces.length !== 3) problems.push(`expected 3 Satoshi faces, got ${check.faces.join(", ")}`);
if (check.pages.length < 5 || check.pages.length > 6) problems.push(`expected 5–6 pages, got ${check.pages.length}`);
const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true });
await browser.close();
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
const file = join(out, "aarnav-agrawal-graduate-brief.pdf"); writeFileSync(file, pdf);
console.log(`PDF: ${file} (${check.pages.length} pages, ${(pdf.length / 1024).toFixed(0)} KB, Satoshi ${check.faces.join(" ")})`);

if (process.argv.includes("--upload")) {
  const req = createRequire(join(root, "packages/db/package.json")); const { createClient } = req("@supabase/supabase-js");
  const env = Object.fromEntries(readFileSync(join(root, "apps/web/.env.local"), "utf8").split("\n").map((l) => l.match(/^([A-Z_]+)="?([^"\n]*)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error: authErr } = await db.auth.signInWithPassword({ email: process.env.GRAD_BRIEF_EMAIL ?? "rls-counsellor1@epicenter-test.dev", password: process.env.GRAD_BRIEF_PW ?? "Test-Passw0rd!" });
  if (authErr) throw new Error(`sign-in failed: ${authErr.message}`);
  const { data: g, error } = await db.from("graduates").select("id, school_id, brief_path").eq("full_name", AARNAV.full_name).eq("graduation_year", AARNAV.graduation_year).eq("is_demo", false).single();
  if (error) throw new Error(`no archive record for ${AARNAV.full_name}: ${error.message}. Run the seed first.`);
  const path = `${g.school_id}/graduate-brief-${createHash("sha256").update(html).digest("hex").slice(0, 16)}.pdf`;
  if (g.brief_path !== path) {
    const up = await db.storage.from("graduate-briefs").upload(path, pdf, { contentType: "application/pdf", upsert: false });
    if (up.error && !/exists|duplicate/i.test(up.error.message)) throw new Error(`upload failed: ${up.error.message}`);
    const { error: e2 } = await db.from("graduates").update({ brief_path: path }).eq("id", g.id); if (e2) throw new Error(e2.message);
  }
  const { data: s } = await db.storage.from("graduate-briefs").createSignedUrl(path, 60);
  const got = s ? Buffer.from(await (await fetch(s.signedUrl)).arrayBuffer()) : Buffer.alloc(0);
  if (got.subarray(0, 5).toString() !== "%PDF-") throw new Error("stored brief did not come back as a PDF");
  console.log(`Stored: graduate-briefs/${path} (private; graduate ${g.id})`);
}
