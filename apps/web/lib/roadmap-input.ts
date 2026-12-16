import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyseGaps, allSubmitted, lifeClause, planRoadmap, studentStage, type LifeKey, type RoadmapDraft, type RoadmapInput } from "@epicenter/ai";
import { loadPlan, planInputs } from "@/lib/profile-builder";
import { buildStudentContext, ibPredicted, STUDENT_VISIBLE } from "@/lib/student-context";
import { todayIST } from "@/lib/opportunity-view";
import { latestCompass } from "@/lib/compass";
import { requestFallbackDraft } from "@/lib/roadmap-request";

// The roadmap generator's input (Stage 15 B6), moved out of the server-action file
// so the counsellor's roadmap page can also build a draft for a student's request
// (Stage 16 item 8). Always the counsellor's own RLS-scoped client.
type Db = SupabaseClient;
/** Counsellor context, private notes included, through their own RLS-scoped client. */
export async function inputFor(db: Db, studentId: string): Promise<RoadmapInput> {
  const today = todayIST();
  const [ctx, { profile }, plan, compass, { data: tasks }] = await Promise.all([buildStudentContext(db, studentId, "counsellor"), planInputs(db, studentId), loadPlan(db, studentId), latestCompass(db, studentId), db.from("tasks").select("title").eq("student_id", studentId)]);
  const p = ctx.profile; const life = ctx.life ?? null;
  return {
    today, grade: profile.grade, stage: studentStage(profile.grade, profile.countries, today, profile.applications), countries: profile.countries, major: profile.major, predicted: p?.predicted_grades ?? {}, ibTotal: ibPredicted(p?.test_scores), scores: Object.entries(p?.test_scores ?? {}).map(([k, v]) => `${k} ${v}`),
    portrait: (compass?.counsellor_content.portrait ?? []).map((s) => s.text), life: life ? (Object.keys(life) as LifeKey[]).flatMap((k) => { const c = lifeClause(k, life); return c ? [`they ${c.replace(/\b(know|around) you\b/g, "$1 them").replace(/\byourself\b/g, "themself").replace(/\byour\b/g, "their").replace(/\byou\b/g, "they")}`] : []; }) : [], venture: life?.venture === "started" || life?.venture === "want",
    activities: (p?.extracurriculars ?? []).flatMap((a) => (a.activity ? [[a.activity, a.role].filter(Boolean).join(", ")] : [])), achievements: (ctx.achievements ?? []).map((a) => `${a.title} (${a.level})`), gaps: analyseGaps(profile), plan: plan.locked ? [] : plan.plan.items,
    existing: (tasks ?? []).map((t) => t.title as string), notes: ctx.notes.filter((n) => n.final_text).map((n) => ({ text: n.final_text!, private: !STUDENT_VISIBLE.includes(n.visibility) })), submitted: allSubmitted(profile), universities: ctx.shortlist.map((s) => s.university_name),
  };
}

/**
 * A student asked for a roadmap: build the draft the first time their counsellor
 * opens the roadmap, with the same rules-first generator and the counsellor's own
 * context. Drafts stay staff-only (0038); the student only ever sees their request.
 * Two page loads at once can't both attach: only the first update wins.
 */
export async function ensureRequestDraft(db: Db, studentId: string): Promise<void> {
  const { data: req } = await db.from("roadmap_requests").select("id, goal").eq("student_id", studentId).eq("status", "waiting").is("draft_id", null).maybeSingle();
  if (!req) return;
  const { data: { user } } = await db.auth.getUser(); if (!user) return;
  try {
    const input = await inputFor(db, studentId);
    let draft: RoadmapDraft = planRoadmap(input, req.goal as string);
    if (!draft.milestones.length) draft = requestFallbackDraft(draft, req.goal as string);
    const { data: made, error } = await db.from("roadmap_drafts").insert({ student_id: studentId, request: req.goal, draft, ai_used: false, created_by: user.id, request_id: req.id }).select("id").single();
    if (error || !made) return;
    const { data: won } = await db.from("roadmap_requests").update({ draft_id: made.id }).eq("id", req.id).is("draft_id", null).select("id").maybeSingle();
    if (!won) await db.from("roadmap_drafts").update({ status: "discarded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", made.id);
  } catch (err) { Sentry.captureException(err, { tags: { ai_feature: "roadmap_request" } }); }
}
