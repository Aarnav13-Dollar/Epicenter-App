"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { generateRoadmap, isGhostwritingRequest, lifeClause, logAiAction, planRoadmap, REFUSAL, ROADMAP_CATEGORIES, VERTICALS, type LifeKey, type RoadmapDraft, type RoadmapInput } from "@epicenter/ai";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
import { loadPlan, planInputs } from "@/lib/profile-builder";
import { buildStudentContext, ibPredicted, STUDENT_VISIBLE } from "@/lib/student-context";
import { todayIST } from "@/lib/opportunity-view";
import { analyseGaps, allSubmitted, studentStage } from "@epicenter/ai";
import { latestCompass } from "@/lib/compass";

export type DraftState = { error?: string; ok?: boolean; refused?: boolean };
const path = (id: string) => revalidatePath(`/counsellor/students/${id}/roadmap`);

/** Counsellor context, private notes included, through their own RLS-scoped client. */
async function inputFor(db: Awaited<ReturnType<typeof createClient>>, studentId: string): Promise<RoadmapInput> {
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
export async function draftRoadmap(studentId: string, request: string): Promise<DraftState> {
  const text = request.trim().slice(0, 500);
  if (text.length < 4) return { error: "Say what you'd like the roadmap to cover." };
  // Refused before anything is read or sent.
  if (isGhostwritingRequest(text)) return { error: REFUSAL, refused: true };
  return once("draftRoadmap", [studentId, text], async () => {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    // Staff only, and only their own caseload. A student can see their own profile row, so role is checked too.
    const [{ data: me }, { data: mine }] = await Promise.all([db.from("users").select("role").eq("id", user.id).maybeSingle(), db.from("student_profiles").select("user_id").eq("user_id", studentId).maybeSingle()]);
    if (!mine || (me?.role !== "counsellor" && me?.role !== "head_of_counselling")) return { error: "This student isn't on your caseload." };
    try {
      const draft = planRoadmap(await inputFor(db, studentId), text);
      if (!draft.milestones.length) return { error: "There wasn't enough on record to draft from. Add a major or target countries first." };
      await db.from("roadmap_drafts").update({ status: "discarded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("student_id", studentId).eq("status", "draft");
      const { data, error } = await db.from("roadmap_drafts").insert({ student_id: studentId, request: text, draft, ai_used: false, created_by: user.id }).select("id").single();
      if (error || !data) return { error: "We couldn't save that draft." };
    } catch (err) { Sentry.captureException(err, { tags: { ai_feature: "roadmap_generation" } }); return { error: "We couldn't draft that just now. Please try again." }; }
    path(studentId);
    return { ok: true };
  });
}
type Stored = RoadmapDraft & { refined?: RoadmapDraft | null };
/** Second pass, after the draft is already on screen. Tried once. It never replaces anything by itself. */
export async function refineRoadmap(draftId: string): Promise<{ ready: boolean }> {
  return once("refineRoadmap", [draftId], async () => {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    const { data: d } = await db.from("roadmap_drafts").select("student_id, request, draft").eq("id", draftId).eq("status", "draft").maybeSingle();
    if (!user || !d) return { ready: false };
    const stored = d.draft as Stored; if (stored.refined !== undefined) return { ready: Boolean(stored.refined) };
    try {
      const { draft, aiUsed } = await generateRoadmap(await inputFor(db, d.student_id as string), d.request as string);
      await db.from("roadmap_drafts").update({ draft: { ...stored, refined: aiUsed ? draft : null } }).eq("id", draftId).eq("status", "draft");
      if (aiUsed) await logAiAction(db, { feature: "roadmap_generation", studentId: d.student_id as string, actorId: user.id, inputRef: draftId, outputText: JSON.stringify(draft.milestones) }).catch((e) => Sentry.captureException(e));
      return { ready: aiUsed };
    } catch (err) { Sentry.captureException(err, { tags: { ai_feature: "roadmap_generation" } }); return { ready: false }; }
  });
}
/** The counsellor chose the AI version. */
export async function adoptRefined(draftId: string): Promise<DraftState> {
  const db = await createClient();
  const { data: d } = await db.from("roadmap_drafts").select("student_id, draft").eq("id", draftId).eq("status", "draft").maybeSingle();
  const refined = (d?.draft as Stored | undefined)?.refined;
  if (!d || !refined) return { error: "That version isn't available any more." };
  const { error } = await db.from("roadmap_drafts").update({ draft: { ...refined, refined: null }, ai_used: true }).eq("id", draftId).eq("status", "draft");
  if (error) return { error: "We couldn't switch to that version." };
  path(d.student_id as string);
  return { ok: true };
}
export interface ApprovedTask { id: string; title: string; due: string; note: string; category: string; vertical: string | null }
/** Only what the counsellor kept, in their words. Tasks start as not started: tick-then-confirm is unchanged. */
export async function approveRoadmap(draftId: string, milestones: { title: string; tasks: ApprovedTask[] }[]): Promise<DraftState> {
  return once("approveRoadmap", [draftId], async () => {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const keep = milestones.slice(0, 8).map((m) => ({ title: m.title.trim().slice(0, 120), tasks: m.tasks.slice(0, 12).map((t) => ({ ...t, title: t.title.trim().slice(0, 200), note: t.note.trim().slice(0, 600) })).filter((t) => t.title) })).filter((m) => m.title && m.tasks.length);
    if (!keep.length) return { error: "Keep at least one task, or discard the draft." };
    if (keep.some((m) => m.tasks.some((t) => !/^20\d\d-\d\d-\d\d$/.test(t.due) || Number.isNaN(Date.parse(t.due))))) return { error: "Every task needs a date." };
    const { data: d } = await db.from("roadmap_drafts").update({ status: "approved", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", draftId).eq("status", "draft").select("student_id, ai_used, draft, request").maybeSingle();
    if (!d) return { error: "This draft has already been approved or discarded." };
    const student = d.student_id as string; const undo = () => db.from("roadmap_drafts").update({ status: "draft", decided_by: null, decided_at: null }).eq("id", draftId);
    const { data: have } = await db.from("roadmap_milestones").select("id, title").eq("student_id", student);
    const rows: Record<string, unknown>[] = [];
    for (const m of keep) {
      let id = have?.find((x) => (x.title as string).toLowerCase() === m.title.toLowerCase())?.id as string | undefined;
      if (!id) { const { data, error } = await db.from("roadmap_milestones").insert({ student_id: student, title: m.title }).select("id").single(); if (error) { await undo(); return { error: "We couldn't add that to the roadmap." }; } id = data.id as string; }
      for (const t of m.tasks) rows.push({ student_id: student, milestone_id: id, title: t.title, description: t.note || null, due_date: t.due, category: (ROADMAP_CATEGORIES as readonly string[]).includes(t.category) ? t.category : "other", vertical: t.vertical && t.vertical in VERTICALS ? t.vertical : null, assignee: "student", status: "not_started", plan_key: `draft:${draftId}:${t.id}` });
    }
    const { error } = await db.from("tasks").insert(rows);
    if (error) { await undo(); return { error: "We couldn't add those tasks. The draft is still here." }; }
    if (d.ai_used) { const before = JSON.stringify((d.draft as RoadmapDraft).milestones.flatMap((m) => m.tasks.map((t) => t.title))); await logAiAction(db, { feature: "roadmap_generation", studentId: student, actorId: user.id, inputRef: draftId, outputText: `approved ${rows.length} tasks`, reviewedBy: user.id, editedBeforeSave: before !== JSON.stringify(keep.flatMap((m) => m.tasks.map((t) => t.title))) }).catch((e) => Sentry.captureException(e)); }
    await createNotification(db, { userId: student, type: "roadmap_updated", title: `${rows.length} new ${rows.length === 1 ? "task" : "tasks"} on your roadmap`, ctaLabel: "See them", ctaHref: "/student/roadmap" });
    path(student);
    return { ok: true };
  });
}
export async function discardRoadmap(draftId: string): Promise<DraftState> {
  const db = await createClient(); const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data } = await db.from("roadmap_drafts").update({ status: "discarded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", draftId).eq("status", "draft").select("student_id").maybeSingle();
  if (!data) return { error: "This draft has already been decided." };
  path(data.student_id as string);
  return { ok: true };
}
