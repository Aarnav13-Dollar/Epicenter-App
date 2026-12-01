import type { SupabaseClient } from "@supabase/supabase-js";
import { reference } from "./reference-cache";
import { toUniversityLife, type UniversityLife } from "../../../packages/ai/src/university-life";

export type AssessmentKind = "checklist" | "likert" | "timed_choice" | "open_text" | "choice";
export interface Assessment { id: string; key: string; kind: AssessmentKind; title: string; summary: string; instructions: string; minutes: number; time_limit_seconds: number | null; attribution: string; attribution_url: string | null }
export type Figure =
  | { type: "matrix"; cells: Cell[] } | { type: "cell"; cell: Cell } | { type: "cubes"; cubes: [number, number, number][] };
export interface Cell { shape: string; n: number; rot: number; fill: number }
export interface Item { id: string; position: number; section: string; prompt: string; options: { value: string; label?: string; figure?: Figure }[]; figure: Figure | null }
export interface Attempt { id: string; assessment_id: string; status: "in_progress" | "complete"; started_at: string; expires_at: string | null; completed_at: string | null }

export async function loadAssessments(db: SupabaseClient): Promise<Assessment[]> {
  return reference("assessments", async () => {
    const { data, error } = await db.from("assessments").select("id, key, kind, title, summary, instructions, minutes, time_limit_seconds, attribution, attribution_url").eq("active", true).order("position");
    if (error) throw new Error(error.message);
    return (data ?? []) as Assessment[];
  });
}
/** Definitions only. Answer keys are in another table nobody can read. */
export const loadItems = (db: SupabaseClient, assessmentId: string): Promise<Item[]> =>
  reference(`items:${assessmentId}`, async () => {
    const { data, error } = await db.from("assessment_items").select("id, position, section, prompt, options, figure").eq("assessment_id", assessmentId).order("position");
    if (error) throw new Error(error.message);
    return (data ?? []) as Item[];
  });
export async function loadAttempts(db: SupabaseClient, studentId: string): Promise<Attempt[]> {
  const { data, error } = await db.from("assessment_attempts").select("id, assessment_id, status, started_at, expires_at, completed_at")
    .eq("student_id", studentId).order("started_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Attempt[];
}
/** The Profile Builder gate: one finished test opens it. */
export const isBuilderUnlocked = (attempts: Pick<Attempt, "status">[]) => attempts.some((a) => a.status === "complete");
/** Items per screen. Interests and statements come in short pages; puzzles one at a time. */
export const pageSize = (kind: AssessmentKind) => (kind === "checklist" || kind === "likert" ? 10 : kind === "choice" ? 5 : 1);
/** Yearly retake is a suggestion, never a lock. */
export const retakeSuggested = (completedAt: string | null, now = new Date()) => Boolean(completedAt) && now.getTime() - Date.parse(completedAt!) > 365 * 86_400_000;
/** The latest finished "University and life" answers. Null until taken. RLS decides whose. */
export async function loadUniversityLife(db: SupabaseClient, studentId: string): Promise<UniversityLife | null> {
  const { data } = await db.from("assessment_attempts").select("id, assessment_responses(value, assessment_items(section))").eq("student_id", studentId).eq("assessment_id", "university_life-v1").eq("status", "complete")
    .order("completed_at", { ascending: false }).limit(1).maybeSingle();
  const rows = (data?.assessment_responses ?? []) as unknown as { value: string; assessment_items: { section: string } }[];
  return toUniversityLife(rows.map((r) => ({ section: r.assessment_items.section, value: r.value })));
}
