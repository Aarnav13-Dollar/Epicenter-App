import type { SupabaseClient } from "@supabase/supabase-js";
import { computeCompass, type CompassContent, type CompassFacts, type CompassInput, type Scores } from "@epicenter/ai";
import { loadUniversityLife } from "@/lib/assessments";
import { buildStudentContext, ibPredicted, type ContextAudience } from "@/lib/student-context";

export interface CompassRow { id: string; version: number; evidence: CompassFacts; counsellor_content: CompassContent; student_draft: CompassContent; ai_used: boolean; created_at: string }
export interface CompassRelease { version: number; content: CompassContent; ai_used: boolean; released_at: string }

/** Latest result per test, for staff (RLS returns nothing to a student). */
async function latestResults(db: SupabaseClient, studentId: string): Promise<Record<string, Scores>> {
  const { data, error } = await db.from("assessment_results").select("assessment_key, scores, created_at").eq("student_id", studentId).order("created_at");
  if (error) throw new Error(error.message);
  return Object.fromEntries((data ?? []).map((r) => [r.assessment_key as string, r.scores as Scores]));
}
async function latestStory(db: SupabaseClient, studentId: string): Promise<{ question: string; answer: string }[]> {
  const { data: attempt } = await db.from("assessment_attempts").select("id").eq("student_id", studentId).eq("status", "complete")
    .like("assessment_id", "story-%").order("completed_at", { ascending: false }).limit(1).maybeSingle();
  if (!attempt) return [];
  const { data } = await db.from("assessment_responses").select("value, assessment_items(prompt, position)").eq("attempt_id", attempt.id);
  return ((data ?? []) as unknown as { value: string; assessment_items: { prompt: string; position: number } }[])
    .sort((a, b) => a.assessment_items.position - b.assessment_items.position)
    .map((r) => ({ question: r.assessment_items.prompt, answer: r.value }));
}

/** audience "student" builds the version a student may see: shared notes only. */
export async function compassFacts(db: SupabaseClient, studentId: string, audience: ContextAudience): Promise<CompassFacts> {
  const [ctx, results, story, life] = await Promise.all([buildStudentContext(db, studentId, audience), latestResults(db, studentId), latestStory(db, studentId), loadUniversityLife(db, studentId)]);
  const input: CompassInput = {
    interests: results.interests, personality: results.personality, reasoning: results.reasoning, story, achievements: ctx.achievements ?? [], life, lifeScores: results.university_life,
    major: ctx.profile?.intended_major, careerInterest: ctx.profile?.career_interest, subjects: ctx.profile?.subjects ?? [],
    ibPredicted: ibPredicted(ctx.profile?.test_scores),
    notes: ctx.notes.filter((n) => n.final_text).map((n) => ({ visibility: n.visibility, text: n.final_text! })),
  };
  return computeCompass(input);
}
export async function latestCompass(db: SupabaseClient, studentId: string): Promise<CompassRow | null> {
  const { data } = await db.from("student_compass").select("*").eq("student_id", studentId).order("version", { ascending: false }).limit(1).maybeSingle();
  return data as CompassRow | null;
}
export async function latestRelease(db: SupabaseClient, studentId: string): Promise<CompassRelease | null> {
  const { data } = await db.from("compass_releases").select("version, content, ai_used, released_at").eq("student_id", studentId).order("version", { ascending: false }).limit(1).maybeSingle();
  return data as CompassRelease | null;
}
/** What a student sees: no scores, no conversation starters. */
export function toStudentVersion(c: CompassContent): CompassContent {
  return { ...c, starters: [] };
}
