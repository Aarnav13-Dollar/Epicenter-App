// node scripts/film/measure-cards.mjs: prints the frame rects (px) of UI elements in 00-film at given ms, for the
// shared-element card transitions in components/film/scenes/card-cuts/data.ts. Needs the film dev server on :3200.
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../../tests/e2e/package.json", import.meta.url).pathname)("@playwright/test");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.goto("http://localhost:3200/film/00-film?render=1", { waitUntil: "load" });
await p.waitForFunction(() => window.__film?.ready === true);
const probes = [
  [8750, "Your update", "rounded-lg"], [8750, "6 Dec 2026", null], [16100, "University of California", "rounded-lg"],
  [29840, "Built for the IB", null], [38060, "Draft roadmap", "rounded-lg"], [1450, "Lakshmi", null], [10450, "Interest scores", "rounded-lg"],
];
for (const [ms, text, cls] of probes) {
  await p.evaluate((m) => window.__seek(m), ms); await p.waitForTimeout(150);
  const r = await p.evaluate(([text, cls]) => {
    const re = new RegExp(text); const els = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && re.test(e.textContent || ""));
    return els.map((e) => { let t = e; if (cls) { while (t && !(t.className?.toString?.() || "").includes(cls)) t = t.parentElement; } t = t || e; const q = t.getBoundingClientRect(); const fs = getComputedStyle(e).fontSize; const m = getComputedStyle(e.closest("[data-film-reframe]") || e).transform; return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height), fs, txt: e.textContent.slice(0, 30), op: getComputedStyle(t).opacity }; });
  }, [text, cls]);
  console.log(ms, text, JSON.stringify(r));
}
await b.close();
