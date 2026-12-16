import { createHash } from "node:crypto";
import { legacyShape } from "@/lib/activities";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { buildPlan, courseMatch, explainPlan, logAiAction, type Plan, type PlanItem, type PlanOverrides, type BasisPart, type PlanProfile, type Vertical } from "@epicenter/ai";
import { basisFor, buildStudentContext, ibPredicted, noteFields } from "@/lib/student-context";
import { loadUniversities } from "@/lib/university-data";
import { loadOpportunities } from "@/lib/opportunities";
import { loadAttempts, isBuilderUnlocked } from "@/lib/assessments";
import { todayIST } from "@/lib/opportunity-view";

export type PlanView = Omit<Plan, "items"> & { items: (PlanItem & { why: string | null })[]; basis?: BasisPart[] };
export interface AcceptedTask { plan_key: string; id: string; status: string; due_date: string | null; title: string; vertical?: Vertical | null; description?: string | null; ib_link?: string | null }

/** Always the STUDENT bundle, whoever asks: shared notes only, released Compass only. */
export async function planInputs(db: SupabaseClient, studentId: string) {
  const [ctx, { data: p }, unis, opps, { data: hides }, { data: ov }, { data: tasks }, { data: apps }] = await Promise.all([
    buildStudentContext(db, studentId, "student"),
    db.from("student_profiles").select("grade").eq("user_id", studentId).maybeSingle(),
    loadUniversities(db), loadOpportunities(db),
    db.from("opportunity_hides").select("opportunity_id"),
    db.from("plan_overrides").select("item_key, action").eq("student_id", studentId),
    db.from("tasks").select("id, plan_key, status, due_date, title, vertical, description, ib_link").eq("student_id", studentId).not("plan_key", "is", null),
    db.from("applications").select("status, shortlist_entries(university_name, country)").eq("student_id", studentId),
  ]);
  const hidden = new Set((hides ?? []).map((h) => h.opportunity_id as string));
  const accepted = (tasks ?? []) as AcceptedTask[];
  const major = ctx.profile?.intended_major ?? null;
  const approved = new Set(ctx.shortlist.filter((s) => s.status === "approved").map((s) => s.university_name));
  const listed = new Set(ctx.shortlist.map((s) => s.university_name));
  const targets = unis.filter((u) => listed.has(u.name));
  const ib = targets.flatMap((u) => u.ibByCourse.filter((c) => major && courseMatch([major], [c.course])).map((c) => ({ points: c.points, university: u.name })));
  const usable = opps.filter((o) => o.status === "approved" && !hidden.has(o.id));
  const profile: PlanProfile = {
    grade: (p?.grade as number | null) ?? null, major, subjects: ctx.profile?.subjects ?? [], countries: ctx.profile?.preferred_countries ?? [],
    budgetSensitive: Boolean(ctx.priorities?.financial_aid_needed), ibPredicted: ibPredicted(ctx.profile?.test_scores),
    activities: (ctx.activities ?? []).map(legacyShape) as PlanProfile["activities"],
    targetIb: ib.sort((a, b) => b.points - a.points || a.university.localeCompare(b.university))[0] ?? null,
    selectiveTargets: targets.filter((u) => u.qsRank !== null && u.qsRank <= 20).sort((a, b) => Number(approved.has(b.name)) - Number(approved.has(a.name))).map((u) => u.name),
    applications: ((apps ?? []) as unknown as { status: string; shortlist_entries: { university_name: string; country: string | null } | null }[]).map((a) => ({ status: a.status, uk: /kingdom/i.test(a.shortlist_entries?.country ?? ""), university: a.shortlist_entries?.university_name ?? "university" })).sort((a, b) => a.university.localeCompare(b.university)),
    bridgeFields: ctx.compass?.fields ?? [], hasCompass: Boolean(ctx.compass),
    themes: ctx.compass?.themes ?? [], life: ctx.life ?? null, predicted: ctx.profile?.predicted_grades ?? {}, noteFields: noteFields(ctx), achievements: (ctx.achievements ?? []).map((a) => ({ title: a.title, level: a.level })),
    completed: accepted.filter((t) => t.status === "complete").map((t) => ({ title: t.title, vertical: (t.vertical ?? opps.find((o) => `opp:${o.id}` === t.plan_key)?.vertical ?? (t.plan_key === "act:cas-project" ? "community_impact" : "super_curricular")) as Vertical })),
  };
  const by = (a: string) => (ov ?? []).filter((o) => o.action === a).map((o) => o.item_key as string);
  const overrides: PlanOverrides = { pinned: by("pin"), removed: by("remove"), added: by("add") };
  return { profile, overrides, opps: usable, accepted, basis: basisFor(ctx) };
}

/** Recomputes when anything it depends on changes (and daily, since it is dated). AI wording only on request. */
export async function loadPlan(db: SupabaseClient, studentId: string, opts: { ai?: boolean; actorId?: string } = {}): Promise<{ locked: true } | { locked: false; plan: PlanView; accepted: AcceptedTask[]; overrides: PlanOverrides; refreshedAt: string; aiUsed: boolean }> {
  // Everything a plan needs is independent, so it loads together.
  const [attempts, { profile, overrides, opps, accepted, basis }, { data: prev }] = await Promise.all([
    loadAttempts(db, studentId), planInputs(db, studentId),
    db.from("profile_plans").select("context_hash, content, ai_used, refreshed_at").eq("student_id", studentId).maybeSingle(),
  ]);
  if (!isBuilderUnlocked(attempts)) return { locked: true };
  const today = todayIST();
  const hash = createHash("sha256").update(JSON.stringify({ v: 3, today, profile, basis, overrides, opps: opps.map((o) => [o.id, o.deadline, o.last_deadline, o.title]).sort() })).digest("hex");
  const old = prev?.content as PlanView | undefined;
  if (prev && old && prev.context_hash === hash && !opts.ai) return { locked: false, plan: old, accepted, overrides, refreshedAt: prev.refreshed_at as string, aiUsed: prev.ai_used as boolean };
  const plan = buildPlan(profile, opps, overrides, today);
  // Wording is reused only while the reasons behind it are unchanged.
  const keep = (i: PlanItem) => { const o = old?.items.find((x) => x.key === i.key); return o?.why && JSON.stringify(o.reasons) === JSON.stringify(i.reasons) ? o.why : null; };
  const fresh = opts.ai ? await explainPlan(plan.items.filter((i) => !keep(i))) : {};
  const view: PlanView = { ...plan, basis, items: plan.items.map((i) => ({ ...i, why: fresh[i.key] ?? keep(i) })) };
  const aiUsed = view.items.some((i) => i.why);
  const refreshedAt = new Date().toISOString();
  const { error } = await db.from("profile_plans").upsert({ student_id: studentId, context_hash: hash, content: view, ai_used: aiUsed, refreshed_at: refreshedAt });
  if (error) Sentry.captureException(new Error(error.message), { tags: { feature: "profile_plan_cache" } });
  if (Object.keys(fresh).length && opts.actorId) await logAiAction(db, { feature: "profile_plan", studentId, actorId: opts.actorId, inputRef: hash.slice(0, 16), outputText: JSON.stringify(fresh) }).catch((e) => Sentry.captureException(e));
  return { locked: false, plan: view, accepted, overrides, refreshedAt, aiUsed };
}
export interface MonthlyReport { id: string; month: string; body: string; ai_used: boolean; status: "draft" | "released"; released_at: string | null; facts: { done: string[]; inProgress: string[]; next: { title: string; date: string | null }[] } }
export async function loadReports(db: SupabaseClient, studentId: string): Promise<MonthlyReport[]> {
  const { data } = await db.from("monthly_reports").select("id, month, body, ai_used, status, released_at, facts").eq("student_id", studentId).order("month", { ascending: false }).limit(12);
  return ((data ?? []) as MonthlyReport[]).map((r) => ({ ...r, facts: { done: r.facts?.done ?? [], inProgress: r.facts?.inProgress ?? [], next: r.facts?.next ?? [] } }));
}
