import type { SupabaseClient } from "@supabase/supabase-js";

export type AssessmentKind = "checklist" | "likert" | "timed_choice" | "open_text";
export interface Assessment { id: string; key: string; kind: AssessmentKind; title: string; summary: string; instructions: string; minutes: number; time_limit_seconds: number | null; attribution: string; attribution_url: string | null }
export type Figure =
  | { type: "matrix"; cells: Cell[] } | { type: "cell"; cell: Cell } | { type: "cubes"; cubes: [number, number, number][] };
export interface Cell { shape: string; n: number; rot: number; fill: number }
export interface Item { id: string; position: number; section: string; prompt: string; options: { value: string; label?: string; figure?: Figure }[]; figure: Figure | null }
export interface Attempt { id: string; assessment_id: string; status: "in_progress" | "complete"; started_at: string; expires_at: string | null; completed_at: string | null }

export async function loadAssessments(db: SupabaseClient): Promise<Assessment[]> {
  const { data, error } = await db.from("assessments").select("*").eq("active", true).order("position");
  if (error) throw new Error(error.message);
  return (data ?? []) as Assessment[];
}
export async function loadAttempts(db: SupabaseClient, studentId: string): Promise<Attempt[]> {
  const { data, error } = await db.from("assessment_attempts").select("id, assessment_id, status, started_at, expires_at, completed_at")
    .eq("student_id", studentId).order("started_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Attempt[];
}
/** The Profile Builder gate: one finished test opens it. */
export const isBuilderUnlocked = (attempts: Pick<Attempt, "status">[]) => attempts.some((a) => a.status === "complete");
/** Items per screen. Interests and statements come in short pages; puzzles one at a time. */
export const pageSize = (kind: AssessmentKind) => (kind === "checklist" || kind === "likert" ? 10 : 1);
/** Yearly retake is a suggestion, never a lock. */
export const retakeSuggested = (completedAt: string | null, now = new Date()) => Boolean(completedAt) && now.getTime() - Date.parse(completedAt!) > 365 * 86_400_000;
