import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortraitSentence } from "@epicenter/ai";
import { buildStudentContext, ibPredicted } from "@/lib/student-context";
import { latestRelease } from "@/lib/compass";
import { loadPlan } from "@/lib/profile-builder";
import { todayIST } from "@/lib/opportunity-view";

export interface PlanPdfData {
  name: string; grade: number | null; term: string; stage: string; major: string | null; career: string | null; countries: string[]; hobbies: string[];
  portrait: Pick<PortraitSentence, "id" | "part" | "kind" | "text">[]; subjects: { name: string; predicted: number | null }[]; ibTotal: number | null; scores: [string, string][];
  activities: { activity: string; role: string; duration: string }[]; achievements: { title: string; level: string; date: string | null; description: string | null }[];
  plan: { horizon: "now" | "next" | "later"; title: string; date: string | null; dateKind: string; hours: number; reasons: string[] }[];
  universities: { name: string; course: string | null; country: string | null; category: string | null }[];
}
export const termOf = (iso: string) => { const y = iso.slice(0, 4); const m = Number(iso.slice(5, 7)); return `${m >= 8 ? "Autumn" : m >= 5 ? "Summer" : "Spring"} ${y}`; };
/** Two copies with the same content are the same plan, whatever day they were made. */
export const planHash = (d: PlanPdfData) => createHash("sha256").update(JSON.stringify({ ...d, stage: "", plan: d.plan.map((p) => ({ ...p, date: p.dateKind === "suggested" ? null : p.date })) })).digest("hex");

/** Always the student's own material, whoever asks: shared notes only, released Compass only. Null until one test is done. */
export async function planPdfData(db: SupabaseClient, studentId: string): Promise<PlanPdfData | null> {
  const [ctx, release, plan, { data: who }, { data: p }] = await Promise.all([
    buildStudentContext(db, studentId, "student"), latestRelease(db, studentId), loadPlan(db, studentId),
    db.from("users").select("full_name").eq("id", studentId).maybeSingle(), db.from("student_profiles").select("grade").eq("user_id", studentId).maybeSingle(),
  ]);
  if (plan.locked || !who) return null;
  const pr = ctx.profile; const predicted = pr?.predicted_grades ?? {};
  return {
    name: (who.full_name as string | null) ?? "Student", grade: (p?.grade as number | null) ?? null, term: termOf(todayIST()), stage: plan.plan.stage.label, major: pr?.intended_major ?? null, career: pr?.career_interest ?? null,
    countries: pr?.preferred_countries ?? [], hobbies: pr?.hobbies ?? [], portrait: (release?.content.portrait ?? []).map(({ id, part, kind, text }) => ({ id, part, kind, text })),
    subjects: (pr?.subjects ?? []).map((name) => ({ name, predicted: predicted[name] ?? null })), ibTotal: ibPredicted(pr?.test_scores), scores: Object.entries(pr?.test_scores ?? {}).filter(([k]) => !/\bib\b/i.test(k)).map(([k, v]) => [k, String(v)]),
    activities: (pr?.extracurriculars ?? []).filter((a) => a.activity?.trim()).map((a) => ({ activity: a.activity!, role: a.role ?? "", duration: (a as { duration?: string }).duration ?? "" })), achievements: (ctx.achievements ?? []).map((a) => ({ title: a.title, level: a.level, date: a.achieved_on, description: a.description })),
    plan: plan.plan.items.map((i) => ({ horizon: i.horizon, title: i.title, date: i.date, dateKind: i.dateKind, hours: i.hours, reasons: i.reasons })),
    universities: ctx.shortlist.filter((s) => s.status === "approved").map((s) => ({ name: s.university_name, course: s.course, country: null, category: s.category })),
  };
}
/** What changed since the copy before it, in plain words. */
export function compareVersions(now: PlanPdfData, before: PlanPdfData | null): string[] {
  if (!before) return ["First approved copy"];
  const out: string[] = []; const n = (x: number, w: string, ws: string) => `${x} more ${x === 1 ? w : ws}`;
  if (now.grade !== before.grade) out.push(`Grade ${before.grade ?? "not set"} to ${now.grade ?? "not set"}`);
  if (now.ibTotal !== before.ibTotal) out.push(`IB prediction ${before.ibTotal ?? "not set"} to ${now.ibTotal ?? "not set"}`);
  if (now.major !== before.major) out.push(`Aiming for ${now.major ?? "nothing yet"}, was ${before.major ?? "nothing yet"}`);
  if (now.activities.length > before.activities.length) out.push(n(now.activities.length - before.activities.length, "activity", "activities"));
  if (now.achievements.length > before.achievements.length) out.push(n(now.achievements.length - before.achievements.length, "achievement", "achievements"));
  if (now.universities.length > before.universities.length) out.push(n(now.universities.length - before.universities.length, "university", "universities"));
  const fresh = now.plan.filter((i) => !before.plan.some((b) => b.title === i.title)).length; if (fresh) out.push(`${fresh} new plan ${fresh === 1 ? "item" : "items"}`);
  return out.length ? out : ["No changes to the headline facts"];
}
export interface PlanVersion { id: string; term: string; snapshot: PlanPdfData; content_hash: string; approved_at: string; approver: string | null }
export async function loadPlanVersions(db: SupabaseClient, studentId: string): Promise<PlanVersion[]> {
  const { data, error } = await db.from("profile_plan_versions").select("id, term, snapshot, content_hash, approved_at, users:approved_by(full_name)").eq("student_id", studentId).order("approved_at", { ascending: false }).limit(20);
  if (error) throw new Error(error.message);
  return (data as unknown as (Omit<PlanVersion, "approver"> & { users: { full_name: string | null } | null })[]).map(({ users, ...v }) => ({ ...v, approver: users?.full_name ?? null }));
}
