// Stage 12B: phrase university summaries from verified fields, one Gemini call.
// usage: node --env-file=apps/web/.env.local generate_university_summaries.mjs facts.json out.sql
// facts.json: {"rows":[{"j":[{id, city, country, founded, students, ...verified fields}]}]}
// Review out.sql, then apply it as a migration.
import { readFileSync, writeFileSync } from "node:fs";
const raw = JSON.parse(readFileSync(process.argv[2], "utf8")); let d = raw.rows[0].j; if (typeof d === "string") d = JSON.parse(d);
const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === "url" ? undefined : v)));
d = d.map(strip);
const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({
  systemInstruction: { parts: [{ text: "Write a 2 sentence plain summary of each university for a school student, using ONLY its given fields. Add no fact, number, reputation claim or adjective of quality that is not given. Copy numbers exactly as digits. Skip missing fields silently. Where you mention an IB requirement, name its course. Do not say 'world-class', 'prestigious' or similar. Never use an em dash." }] },
  contents: [{ parts: [{ text: 'Return ONLY a JSON array of {"id","summary"}.\n' + JSON.stringify(d) }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } }) });
if (!r.ok) { console.log("HTTP", r.status, (await r.text()).slice(0, 300)); process.exit(1); }
const out = JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text).join(""));
const nums = (s) => (s.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(\.\d+)?/g) ?? []);
const ok = [], bad = [];
for (const o of out) { const f = d.find((x) => x.id === o.id); if (!f) continue; const allow = new Set(nums(JSON.stringify(f))); (nums(o.summary).every((n) => allow.has(n)) && !/prestig|world-class|renowned|top[- ]|leading|best|—/i.test(o.summary) ? ok : bad).push(o); }
console.log("kept", ok.length, "dropped", bad.map((b) => b.id + ": " + b.summary)); ok.forEach((o) => console.log("-", o.id, ":", o.summary));
const q = (s) => "'" + s.replace(/'/g, "''") + "'";
writeFileSync(process.argv[3], "-- Stage 12B: summaries phrased by Gemini 2.5 Flash on 30 Nov 2026 from verified\n-- fields only. Number-checked against those fields; shown with the AI badge.\n" + ok.map((o) => `update public.university_profiles p set ai_summary = ${q(o.summary)} from public.universities u where u.id = p.university_id and u.name = ${q(o.id)};`).join("\n") + "\n");
