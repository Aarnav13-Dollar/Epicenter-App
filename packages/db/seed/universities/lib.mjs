// Pure logic for the university importer (import.mjs). Same rules as the
// Stage 12 thirty: each fact needs its official page (HTTP 200), the evidence
// text found on that page, and a year. Anything else stays null. Never guessed.
import { checkSource, jsonLit, lit, arrLit, numberOnPage, splitEvidence, stable } from "../lib/source-check.mjs";

export const CSV_COLUMNS = ["university", "country", "field", "value", "source_url", "evidence", "year", "note"];

const int = (v) => (/^\d+$/.test(v) ? Number(v) : NaN);
const num = (v) => (/^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN);
const oneOf = (...xs) => (v) => (xs.includes(v) ? v : NaN);

/**
 * Supported fields. `parse` turns the CSV value into the stored value (NaN = invalid);
 * `number` means the figure itself must appear in the evidence text, so a typo is caught.
 */
export const FIELDS = {
  website: { column: "website", parse: (v) => (/^https:\/\//.test(v) ? v : NaN) },
  city: { column: "city", parse: (v) => v || NaN, inEvidence: true },
  school_type: { column: "school_type", parse: oneOf("public", "private") },
  setting: { column: "setting", parse: oneOf("urban", "suburban", "rural") },
  founded_year: { column: "founded_year", parse: int, number: true },
  enrolment: { column: "enrolment", parse: int, number: true },
  acceptance_rate: { column: "acceptance_rate", parse: num, number: true },
  international_pct: { column: "international_pct", parse: num, number: true },
  tuition_international: { column: "tuition_international", parse: (v) => { const m = /^([A-Z]{3}) (\d+(\.\d+)?)$/.exec(v); return m ? { amount: Number(m[2]), currency: m[1] } : NaN; }, number: true },
  student_faculty_ratio: { column: "student_faculty_ratio", parse: (v) => (/^\d+(\.\d+)?:1$/.test(v) ? v : NaN), number: true },
  application_system: { column: "application_system", parse: (v) => v || NaN },
  deadlines: { column: "deadlines", parse: (v) => v || NaN },
  typical_ib_requirement: { column: "typical_ib_requirement", parse: (v) => v || NaN },
  typical_ib_points: { column: "typical_ib_points", parse: (v) => { const n = int(v); return n >= 24 && n <= 45 ? n : NaN; }, number: true },
  courses: { column: "courses", parse: (v) => { const a = v.split(";").map((s) => s.trim()).filter(Boolean); return a.length ? a : NaN; }, itemsOnPage: true },
};
export const REPORT_FIELDS = Object.keys(FIELDS);

const bad = (v) => typeof v === "number" && Number.isNaN(v);
const key = (name) => name.trim().toLowerCase();

/** Groups CSV rows by university. A row with no `field` only says the university exists. */
export function groupRows(rows) {
  const out = new Map(); const errors = [];
  for (const r of rows) {
    if (!r.university || !r.country) { errors.push({ line: r._line, reason: "university and country are required" }); continue; }
    const k = key(r.university);
    if (!out.has(k)) out.set(k, { name: r.university.trim(), country: r.country.trim(), facts: [] });
    if (r.field) out.get(k).facts.push(r);
  }
  return { universities: [...out.values()], errors };
}

/**
 * Verifies one fact row. Returns { ok: true, value, source } or { ok: false, reason }.
 * Rejected: unknown field, bad value, no year, dead link, evidence missing from the page,
 * or a figure that is not in its own evidence.
 */
export async function verifyFact(r, fetchPage) {
  const spec = FIELDS[r.field];
  if (!spec) return { ok: false, reason: `unsupported field "${r.field}"` };
  const value = spec.parse(r.value ?? "");
  if (bad(value)) return { ok: false, reason: `invalid value "${r.value}"` };
  const url = r.field === "website" ? r.value : r.source_url;
  const year = int(r.year ?? "");
  if (bad(year) || year < 2000 || year > 2100) return { ok: false, reason: "a year is required" };
  const evidence = splitEvidence(r.evidence);
  if (spec.itemsOnPage) evidence.push(...value);
  if (!evidence.length && r.field !== "website") return { ok: false, reason: "evidence text is required" };
  if (spec.number && !/^computed/i.test(r.note ?? "")) {
    const figure = r.field === "tuition_international" ? value.amount : r.field === "student_faculty_ratio" ? value.split(":")[0] : value;
    if (!evidence.some((e) => numberOnPage(figure, e))) return { ok: false, reason: `the figure ${figure} is not in its evidence text` };
  }
  if (spec.inEvidence && !evidence.some((e) => e.toLowerCase().includes(String(value).toLowerCase()))) return { ok: false, reason: `"${value}" is not in its evidence text` };
  const check = await checkSource(fetchPage, url, evidence);
  if (!check.ok) return { ok: false, reason: check.reason };
  return { ok: true, value, source: stable({ url, year, ...(r.note ? { note: r.note } : {}) }) };
}

/** Verifies every fact of every university. Later rows for the same field win only if they verify. */
export async function verifyAll(universities, fetchPage) {
  const results = [];
  for (const u of universities) {
    const verified = {}; const rejected = [];
    for (const f of u.facts) {
      const res = await verifyFact(f, fetchPage);
      if (res.ok) verified[f.field] = { value: res.value, source: res.source };
      else rejected.push({ line: f._line, field: f.field, reason: res.reason });
    }
    results.push({ name: u.name, country: u.country, verified, rejected });
  }
  return results;
}

const DOMAIN = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; } };

/** Every profile column the importer can write, with its SQL type, in a fixed order. */
const COLUMNS = [["city", "text"], ["school_type", "text"], ["setting", "text"], ["founded_year", "smallint"], ["enrolment", "integer"], ["acceptance_rate", "numeric"], ["international_pct", "numeric"], ["tuition_international", "numeric"], ["tuition_currency", "text"], ["student_faculty_ratio", "text"], ["application_system", "text"], ["deadlines", "text"], ["typical_ib_requirement", "text"], ["typical_ib_points", "smallint"], ["courses", "text[]"], ["flagship_courses", "text[]"], ["website", "text"]];

/** Verified facts as { column: SQL literal }; everything else is null. */
function profileValues(verified) {
  const out = {};
  for (const [f, v] of Object.entries(verified)) {
    if (f === "tuition_international") { out.tuition_international = lit(v.value.amount); out.tuition_currency = lit(v.value.currency); }
    else if (f === "courses") { out.courses = arrLit(v.value); out.flagship_courses = arrLit(v.value.slice(0, 3)); }
    else out[FIELDS[f].column] = lit(v.value);
  }
  return out;
}

/**
 * Idempotent SQL. Natural keys: lower(name) on universities (migration 0075; an
 * existing row is never changed) and university_id on university_profiles. A
 * profile update writes only verified columns (an unverified one keeps what is
 * there), merges `sources`, and skips rows that would not change, so a second
 * run writes nothing. A university with no verified fact gets only its name row.
 */
export function buildSql(results) {
  const byKey = new Map(); for (const r of results) byKey.set(key(r.name), r); // last wins, one row per key
  const rows = [...byKey.values()];
  const out = [`-- Generated by packages/db/seed/universities/import.mjs. Idempotent: safe to run twice.`];
  if (!rows.length) return out.join("\n") + "\n";
  out.push(`insert into public.universities (name, country, domain, web_page) values\n${rows.map((r) => { const site = r.verified.website?.value ?? null; return `  (${lit(r.name)}, ${lit(r.country)}, ${lit(site && DOMAIN(site))}, ${lit(site)})`; }).join(",\n")}\non conflict ((lower(name))) do nothing;`);
  const prof = rows.filter((r) => Object.keys(r.verified).length);
  if (prof.length) {
    const names = COLUMNS.map(([c]) => c);
    const values = prof.map((r) => {
      const v = profileValues(r.verified);
      const sources = Object.fromEntries(Object.entries(r.verified).sort(([a], [b]) => a.localeCompare(b)).map(([f, x]) => [FIELDS[f].column, x.source]));
      return `  (${[lit(r.name), ...names.map((c) => v[c] ?? "null"), jsonLit(sources)].join(", ")})`;
    });
    const P = "public.university_profiles";
    // courses and flagship_courses are NOT NULL (default '{}'): empty means "not verified" here.
    const arr = (c) => COLUMNS.find(([n]) => n === c)[1] === "text[]";
    const kept = (c) => (arr(c) ? `coalesce(nullif(excluded.${c}, '{}'), ${P}.${c})` : `coalesce(excluded.${c}, ${P}.${c})`);
    out.push(`insert into ${P} (university_id, ${names.join(", ")}, sources)
select u.id, ${COLUMNS.map(([c, t]) => (t === "text[]" ? `coalesce(v.${c}::${t}, '{}')` : `v.${c}::${t}`)).join(", ")}, v.sources
from (values
${values.join(",\n")}
) v(name, ${names.join(", ")}, sources)
join public.universities u on lower(u.name) = lower(v.name)
on conflict (university_id) do update set ${names.map((c) => `${c} = ${kept(c)}`).join(", ")}, sources = ${P}.sources || excluded.sources
where (${names.map((c) => `${P}.${c}`).join(", ")}) is distinct from (${names.map(kept).join(", ")})
   or not ${P}.sources @> excluded.sources;`);
  }
  return out.join("\n\n") + "\n";
}

/** Per university: each supported field either verified (with url and year) or null with the reason. */
export function buildReport(results) {
  const universities = results.map((r) => ({
    name: r.name, country: r.country,
    verified: Object.fromEntries(Object.entries(r.verified).map(([f, v]) => [f, { value: v.value, ...v.source }])),
    null: Object.fromEntries(REPORT_FIELDS.filter((f) => !r.verified[f]).map((f) => [f, r.rejected.filter((x) => x.field === f).map((x) => x.reason).join(" ; ") || "not supplied"])),
  }));
  const fieldTotals = Object.fromEntries(REPORT_FIELDS.map((f) => [f, results.filter((r) => r.verified[f]).length]));
  return stable({ universities: universities.length, withProfile: results.filter((r) => Object.keys(r.verified).length).length, factsVerified: results.reduce((n, r) => n + Object.keys(r.verified).length, 0), factsRejected: results.reduce((n, r) => n + r.rejected.length, 0), fieldTotals, detail: universities });
}
