// Re-fetches every official page and confirms the evidence text is on it.
// node check.mjs              -> every row; writes verified.json (passing rows only), lists failures
// node check.mjs --stage 16   -> only rows tagged { stage: 16 }; writes verified-stage16.json
// Fetching is polite (one at a time, a pause, a timeout, an honest User-Agent):
// sites that refuse it are listed as failures, never worked around.
import { writeFileSync } from "node:fs";
import { ROWS } from "./data.mjs";
import { makeFetcher, checkSource } from "../lib/source-check.mjs";
const i = process.argv.indexOf("--stage"); const stage = i > 0 ? Number(process.argv[i + 1]) : null;
const rows = stage ? ROWS.filter((r) => r.stage === stage) : ROWS;
const fetchPage = makeFetcher({ delayMs: 500 });
const pass = [], fail = [];
for (const r of rows) {
  const res = await checkSource(fetchPage, r.url, r.ev);
  if (res.ok) pass.push(r); else fail.push(`${r.subject} | ${r.title} | ${res.reason}`);
}
writeFileSync(new URL(stage ? `./verified-stage${stage}.json` : "./verified.json", import.meta.url), JSON.stringify(pass, null, 1) + "\n");
const by = {}; for (const r of pass) by[r.subject] = (by[r.subject] ?? 0) + 1;
console.log(pass.length, "verified of", rows.length, by); for (const f of fail) console.log("FAIL", f);
