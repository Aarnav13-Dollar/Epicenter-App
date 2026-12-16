// Pure logic for school activities (school-import.mjs) and for turning rows
// checked by check.mjs into SQL (to-sql.mjs). Both produce idempotent upserts
// keyed on the opportunities_dedupe index (normalised title, school, organiser).
import { checkSource, dateInText, jsonLit, lit, arrLit, splitEvidence } from "../lib/source-check.mjs";

export const PILOT_SCHOOL_ID = "5c000000-0000-0000-0000-000000000001";
export const SUBJECTS = ["economics", "business", "computer_science", "ai_engineering", "engineering", "political_science_sociology", "psychology", "biology_medicine"];
export const TYPES = ["club", "competition", "olympiad", "research", "summer_school", "essay_contest", "course", "internship", "community_project", "publication", "event"];
export const VERTICALS = ["academic", "co_curricular", "super_curricular", "extracurricular", "community_impact"];
export const SCHOOL_COLUMNS = ["title", "organiser", "type", "subjects", "vertical", "grades", "effort_hours", "format", "location", "cas", "cost_type", "cost_note", "description", "source_url", "evidence", "deadline", "event_date"];

const list = (v) => String(v ?? "").split(";").map((s) => s.trim()).filter(Boolean);
const iso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * One CSV row to an opportunity, or { reason } when it must be rejected.
 * School entries may have no public page. A date needs a page that shows it:
 * the importer never stores a date it could not read on an official page.
 */
export async function verifySchoolRow(r, fetchPage, schoolId = PILOT_SCHOOL_ID) {
  const title = (r.title ?? "").trim();
  if (title.length < 3 || title.length > 160) return { reason: "title must be 3 to 160 characters" };
  const type = r.type || "club";
  if (!TYPES.includes(type)) return { reason: `unknown type "${type}"` };
  const subjects = list(r.subjects);
  if (!subjects.length) return { reason: "at least one subject is required" };
  const unknown = subjects.filter((s) => !SUBJECTS.includes(s));
  if (unknown.length) return { reason: `unknown subject ${unknown.join(", ")}` };
  const vertical = r.vertical || (type === "club" ? "co_curricular" : type === "community_project" ? "community_impact" : "extracurricular");
  if (!VERTICALS.includes(vertical)) return { reason: `unknown vertical "${vertical}"` };
  const grades = r.grades ? list(r.grades).map(Number) : [9, 10, 11, 12];
  if (grades.some((g) => ![9, 10, 11, 12].includes(g))) return { reason: "grades are 9 to 12, separated by ;" };
  const hours = r.effort_hours ? Number(r.effort_hours) : 20;
  if (!Number.isInteger(hours) || hours <= 0 || hours > 1000) return { reason: "effort_hours must be a whole number of hours" };
  const format = r.format || "in_person";
  if (!["online", "in_person", "hybrid"].includes(format)) return { reason: `unknown format "${format}"` };
  const cost = r.cost_type || "free";
  if (!["free", "paid"].includes(cost)) return { reason: `cost_type is free or paid` };
  const cas = /^(y|yes|true|1)$/i.test(r.cas ?? "");
  const evidence = splitEvidence(r.evidence);
  const url = r.source_url || null;
  for (const d of ["deadline", "event_date"]) {
    if (!r[d]) continue;
    if (!iso(r[d])) return { reason: `${d} must be YYYY-MM-DD` };
    if (!url) return { reason: `${d} needs a source_url whose page shows it: dates are never stored without one` };
    if (!evidence.some((e) => dateInText(r[d], e))) return { reason: `${d} ${r[d]} is not in the evidence text` };
  }
  if (url) {
    if (!evidence.length) return { reason: "a source_url needs evidence text from that page" };
    const check = await checkSource(fetchPage, url, evidence);
    if (!check.ok) return { reason: check.reason };
  } else if (evidence.length) return { reason: "evidence given without a source_url" };
  return { row: {
    title, organiser: (r.organiser || "Indus International School").trim(), type, subjects, vertical, grades, effort_hours: hours, format,
    location: r.location || null, ib_links: cas ? ["CAS"] : [], cost_type: cost, cost_note: r.cost_note || null, value_note: r.description || null,
    registration_url: url, source_url: url, evidence, deadline: r.deadline || null, event_date: r.event_date || null,
    self_paced: false, recurring: true, india_eligible: true, eligibility_notes: null, pay_to_play: false, scope: "school", school_id: schoolId, status: "approved",
  } };
}

const COLS = ["title", "organiser", "type", "subjects", "vertical", "grades", "india_eligible", "eligibility_notes", "cost_type", "cost_note", "pay_to_play", "effort_hours", "format", "location", "deadline", "last_deadline", "event_date", "recurring", "self_paced", "registration_url", "source_url", "evidence", "ib_links", "value_note", "status", "scope", "school_id"];
const value = (c, v) => (c === "subjects" || c === "ib_links" ? arrLit(v ?? []) : c === "grades" ? arrLit(v ?? [], "smallint") : c === "evidence" ? jsonLit(v ?? []) : c === "school_id" ? (v ? `${lit(v)}::uuid` : "null") : ["deadline", "last_deadline", "event_date"].includes(c) ? (v ? `${lit(v)}::date` : "null") : lit(v ?? null));
// Columns an update may change. status, verified_at and created_by are left to the app once a row exists.
const UPDATABLE = COLS.filter((c) => !["title", "organiser", "school_id", "scope", "status"].includes(c));

const TYPES_SQL = { subjects: "text[]", grades: "smallint[]", ib_links: "text[]", evidence: "jsonb", school_id: "uuid", deadline: "date", last_deadline: "date", event_date: "date", india_eligible: "boolean", pay_to_play: "boolean", recurring: "boolean", self_paced: "boolean", effort_hours: "smallint" };
const normKey = (o) => `${o.title.toLowerCase().replace(/[^a-z0-9]+/g, "")}|${o.school_id ?? ""}|${o.organiser}`;

/**
 * Idempotent upsert for a set of opportunities, keyed on the opportunities_dedupe
 * index (normalised title, school, organiser). Duplicate keys in the input: the
 * last row wins. On conflict only content columns change, and only when they differ,
 * so a second run writes nothing. Status and verification of an existing row are kept.
 */
export function buildOpportunitySql(rows, header) {
  const byKey = new Map(); for (const o of rows) byKey.set(normKey(o), o);
  const list = [...byKey.values()];
  const out = [`-- ${header}. Idempotent: safe to run twice.`];
  if (!list.length) return out.join("\n") + "\n";
  const T = "public.opportunities";
  out.push(`insert into ${T} (${COLS.join(", ")}, verified_at)
select ${COLS.map((c) => `v.${c}${TYPES_SQL[c] ? `::${TYPES_SQL[c]}` : ""}`).join(", ")}, now()
from (values
${list.map((o) => `  (${COLS.map((c) => value(c, o[c])).join(", ")})`).join(",\n")}
) v(${COLS.join(", ")})
on conflict ((lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g'))), (coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid)), organiser)
do update set ${UPDATABLE.map((c) => `${c} = excluded.${c}`).join(", ")}
where (${UPDATABLE.map((c) => `${T}.${c}`).join(", ")}) is distinct from (${UPDATABLE.map((c) => `excluded.${c}`).join(", ")});`);
  return out.join("\n\n") + "\n";
}

export async function verifySchoolCsv(rows, fetchPage, schoolId) {
  const ok = [], rejected = [];
  for (const r of rows) {
    const res = await verifySchoolRow(r, fetchPage, schoolId);
    if (res.row) ok.push(res.row); else rejected.push({ line: r._line, title: r.title ?? "", reason: res.reason });
  }
  return { ok, rejected };
}

/** A row verified by check.mjs (data.mjs shape) to the table's columns, as load.mjs maps it. */
export const fromChecked = (r) => ({
  title: r.title, organiser: r.organiser, type: r.type, subjects: [r.subject, ...r.subjects], vertical: r.vertical, grades: r.grades,
  india_eligible: r.india === "y" ? true : r.india === "n" ? false : null, eligibility_notes: r.indiaNote,
  cost_type: r.cost, cost_note: r.costNote, pay_to_play: r.p2p, effort_hours: r.hours, format: r.format, location: null,
  deadline: /^\d/.test(r.dl) ? r.dl : null, last_deadline: r.dl.startsWith("E:") ? r.dl.slice(2) : null, event_date: r.event,
  recurring: true, self_paced: r.dl === "R", registration_url: r.url, source_url: r.url, evidence: r.ev, ib_links: r.ib, value_note: r.value,
  status: "approved", scope: "global", school_id: null,
});
