// Loads verified.json as the Epicenter admin, through RLS. Skips what exists.
// Every date, link and claim was checked by check.mjs against the official page.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const { error: e } = await db.auth.signInWithPassword({ email: process.env.EPI_EMAIL, password: process.env.EPI_PASSWORD });
if (e) throw e;
const rows = JSON.parse(readFileSync(new URL("./verified.json", import.meta.url)));
const { data: have } = await db.from("opportunities").select("title, organiser");
const seen = new Set((have ?? []).map((r) => `${r.title}|${r.organiser}`));
const todo = rows.filter((r) => !seen.has(`${r.title}|${r.organiser}`)).map((r) => ({
  title: r.title, organiser: r.organiser, type: r.type, subjects: [r.subject, ...r.subjects], vertical: r.vertical, grades: r.grades,
  india_eligible: r.india === "y" ? true : r.india === "n" ? false : null, eligibility_notes: r.indiaNote,
  cost_type: r.cost, cost_note: r.costNote, pay_to_play: r.p2p, effort_hours: r.hours, format: r.format,
  deadline: /^\d/.test(r.dl) ? r.dl : null, last_deadline: r.dl.startsWith("E:") ? r.dl.slice(2) : null, event_date: r.event,
  self_paced: r.dl === "R", registration_url: r.url, source_url: r.url, evidence: r.ev, ib_links: r.ib, value_note: r.value, status: "approved",
}));
for (let i = 0; i < todo.length; i += 40) { const { error } = await db.from("opportunities").insert(todo.slice(i, i + 40)); if (error) throw error; }
console.log("inserted", todo.length);
