// Shared, pure helpers for the verified-source importers (Stage 12 rule: "a null
// beats a guess"). A fact is kept only when its official page was fetched with
// HTTP 200 and every piece of evidence text is on it. Nothing here guesses.

/** Honest client name, no person. Sites that refuse it are not worked around. */
export const USER_AGENT = "Mozilla/5.0 (compatible; EpicenterEducation-SourceCheck/1.0; university and opportunity data check)";

const ENT = { nbsp: " ", amp: "&", quot: '"', "#39": "'", "#x27": "'", rsquo: "’", lsquo: "‘", ldquo: '"', rdquo: '"', ndash: "–", mdash: "—", reg: "®", trade: "™", sup2: "²", "#8217": "’", "#8211": "–", "#8212": "—", "#8216": "‘", "#x2019": "’", "#x2013": "–", "#160": " " };

/** Page HTML (or evidence text) to comparable plain text: tags, scripts and entities gone, quotes and spaces unified, lower case. */
export const norm = (s) => String(s)
  .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--|-->/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&([a-z0-9#]+);/gi, (m, k) => ENT[k.toLowerCase()] ?? " ")
  .replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[®™]/g, "").replace(/[​  ]/g, " ")
  .replace(/\s+/g, " ").trim().toLowerCase();

/** Evidence cells hold one or more snippets separated by " | ". */
export const splitEvidence = (cell) => String(cell ?? "").split(" | ").map((e) => e.trim()).filter(Boolean);

/** Which snippets are missing from the page text (already normalised). */
export const missingEvidence = (pageText, evidence) => evidence.filter((e) => !pageText.includes(norm(e)));

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. Returns objects keyed by header. */
export function parseCsv(text) {
  const rows = []; let row = []; let field = ""; let quoted = false;
  const src = String(text).replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((f) => f.trim() !== "") && !String(r[0] ?? "").trim().startsWith("#"));
  if (!head) return [];
  const keys = head.map((h) => h.trim());
  return body.map((r, i) => Object.fromEntries([["_line", i + 2], ...keys.map((k, j) => [k, (r[j] ?? "").trim()])]));
}

/** SQL literal. null/undefined/"" become null. */
export const lit = (v) => (v === null || v === undefined || v === "" ? "null" : typeof v === "number" ? String(v) : typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
export const jsonLit = (v) => `${lit(JSON.stringify(v))}::jsonb`;
export const arrLit = (a, type = "text") => (a.length ? `array[${a.map(lit).join(", ")}]::${type}[]` : `'{}'::${type}[]`);

/** JSON with keys sorted at every level, so output is byte-stable. */
export const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v);

/** Digits of a number as they could appear on a page: 28500 matches "28,500", "28 500" or "28500". */
export const numberOnPage = (value, text) => {
  const want = String(value).replace(/[,\s]/g, "");
  const have = norm(text).replace(/(\d)[,\s](?=\d{3}\b)/g, "$1");
  return new RegExp(`(^|[^0-9.])${want.replace(".", "\\.")}([^0-9]|\\.(?!\\d)|$)`).test(have);
};

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** The ways an ISO date is written on official pages. */
export function dateForms(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return [];
  const [, y, mo, d] = m; const name = MONTHS[Number(mo) - 1]; const short = name.slice(0, 3); const day = String(Number(d));
  const forms = [iso, `${day} ${name} ${y}`, `${name} ${day}, ${y}`, `${name} ${day} ${y}`, `${day} ${short} ${y}`, `${short} ${day}, ${y}`, `${day}/${mo}/${y}`, `${d}/${mo}/${y}`, `${day} ${name}`, `${name} ${day}`, `${day}th ${name}`, `${day}st ${name}`, `${day}nd ${name}`, `${day}rd ${name}`];
  return [...new Set(forms)];
}
export const dateInText = (iso, text) => { const t = norm(text); return dateForms(iso).some((f) => t.includes(f)); };

/**
 * Polite page fetcher: one request at a time, a pause between requests, a
 * timeout, an honest User-Agent, and a cache so each URL is fetched once.
 * Returns { status, text } with text already normalised; status 0 on network failure.
 */
export function makeFetcher({ fetchImpl = globalThis.fetch, delayMs = 800, timeoutMs = 30000, log = () => {} } = {}) {
  const cache = new Map(); let chain = Promise.resolve();
  return (url) => {
    if (!cache.has(url)) {
      const p = chain.then(async () => {
        let out;
        try {
          const res = await fetchImpl(url, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" }, redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
          const type = res.headers?.get?.("content-type") ?? "";
          const body = /pdf|octet-stream|image\//i.test(type) ? "" : await res.text();
          out = { status: res.status, text: norm(body) };
        } catch (e) { out = { status: 0, text: "", error: String(e?.cause?.code ?? e?.name ?? e) }; }
        log(`${out.status} ${url}`);
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        return out;
      });
      chain = p.catch(() => {});
      cache.set(url, p);
    }
    return cache.get(url);
  };
}

/** Checks one URL against its evidence. ok=false with a reason when the link is dead or evidence is missing. */
export async function checkSource(fetchPage, url, evidence) {
  if (!/^https:\/\//.test(url ?? "")) return { ok: false, reason: "source_url must be an https:// link" };
  const page = await fetchPage(url);
  if (page.status !== 200) return { ok: false, reason: page.status ? `HTTP ${page.status}` : `fetch failed${page.error ? ` (${page.error})` : ""}`, page };
  const missing = missingEvidence(page.text, evidence);
  if (missing.length) return { ok: false, reason: `evidence not found: ${missing.join(" ; ")}`, page };
  return { ok: true, page };
}
