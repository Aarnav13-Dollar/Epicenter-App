// Re-fetches every official page and confirms the evidence text is on it.
// node check.mjs           -> writes verified.json (passing rows only), lists failures
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { ROWS } from "./data.mjs";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128 Safari/537.36";
const ent = { nbsp: " ", amp: "&", quot: '"', "#39": "'", "#x27": "'", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "—", reg: "®", trade: "™", sup2: "²", "#8217": "’", "#8211": "–", "#8216": "‘", "#x2019": "’", "#x2013": "–" };
const norm = (s) => s.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--|-->/g, " ").replace(/<[^>]+>/g, " ").replace(/&([a-z0-9#]+);/gi, (m, k) => ent[k] ?? " ")
  .replace(/[’‘]/g, "'").replace(/[®™]/g, "").replace(/[​  ]/g, " ").replace(/\s+/g, " ").toLowerCase();
const cache = new Map();
const get = (u) => { if (!cache.has(u)) { try { cache.set(u, execFileSync("curl", ["-sSL", "--compressed", "-m", "40", "-A", UA, "-w", "\n%{http_code}", u], { maxBuffer: 3e7, stdio: ["ignore", "pipe", "ignore"] }).toString()); } catch { cache.set(u, "\n000"); } } return cache.get(u); };
const pass = [], fail = [];
for (const r of ROWS) {
  const raw = get(r.url); const code = raw.slice(raw.lastIndexOf("\n") + 1); const text = norm(raw);
  const missing = code !== "200" ? [`HTTP ${code}`] : r.ev.filter((e) => !text.includes(norm(e).trim()));
  (missing.length ? fail : pass).push(missing.length ? `${r.subject} | ${r.title} | ${missing.join(" ; ")}` : r);
}
writeFileSync(new URL("./verified.json", import.meta.url), JSON.stringify(pass, null, 1) + "\n");
const by = {}; for (const r of pass) by[r.subject] = (by[r.subject] ?? 0) + 1;
console.log(pass.length, "verified of", ROWS.length, by); for (const f of fail) console.log("FAIL", f);
