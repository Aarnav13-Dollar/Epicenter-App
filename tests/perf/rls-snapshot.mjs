// Every row id each role can read, from every table. Used to prove a policy
// rewrite changed nothing:  node rls-snapshot.mjs before ; … ; node rls-snapshot.mjs after
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { client } from "./fixtures.mjs";
const T = "users student_profiles counsellor_caseloads notes roadmap_milestones tasks shortlist_entries student_priorities applications application_requirements documents calendar_events google_calendar_connections forms form_assignments form_responses student_signals risk_flags stalled_task_alerts reassignment_snapshots ai_action_log notifications universities university_profiles recommendation_runs alumni_profiles buddy_requests assessments assessment_items assessment_item_keys assessment_attempts assessment_responses assessment_results student_compass compass_releases schools opportunities opportunity_hides opportunity_flags discovery_runs profile_plans plan_overrides monthly_reports parent_invites parent_links consent_texts parent_consents".split(" ");
const WHO = ["rls-student1", "rls-student2", "demo-student1", "s13-student", "rls-counsellor1", "rls-counsellor2", "rls-head", "s13-admin", "s13-parent", "s13-parent-other"];
const out = {};
for (const w of WHO) { const c = await client(w); for (const t of T) { const rows = []; for (let from = 0; ; from += 1000) { const { data, error } = await c.from(t).select("*").range(from, from + 999); if (error) { rows.push(error.code); break; } rows.push(...data); if (data.length < 1000) break; }
  const s = rows.map((r) => JSON.stringify(r)).sort(); out[`${w}:${t}`] = [s.length, createHash("sha256").update(s.join("\n")).digest("hex").slice(0, 16)]; } }
writeFileSync(new URL(`../../.rls-${process.argv[2]}.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, "role/table views,", Object.values(out).reduce((a, [n]) => a + n, 0), "rows");
