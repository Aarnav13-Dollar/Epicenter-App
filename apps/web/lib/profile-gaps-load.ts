import type { SupabaseClient } from "@supabase/supabase-js";
import type { GapInput } from "@/lib/profile-gaps";

/** Everything profileGaps() counts, read through the caller's RLS-scoped client. */
export async function loadGapInput(db: SupabaseClient, studentId: string): Promise<GapInput> {
  const [{ data: p }, { count: achieved }, { count: activityRows }, { data: attempts }, { data: release }, { data: priorities }] = await Promise.all([
    db.from("student_profiles")
      .select("grade, intended_major, career_interest, subjects, hobbies, preferred_countries, extracurriculars, test_scores, predicted_grades")
      .eq("user_id", studentId).maybeSingle(),
    db.from("achievements").select("id", { count: "exact", head: true }).eq("student_id", studentId),
    db.from("student_activities").select("id", { count: "exact", head: true }).eq("student_id", studentId).eq("hidden_by_student", false),
    db.from("assessment_attempts").select("assessment_id").eq("student_id", studentId).eq("status", "complete"),
    db.from("compass_releases").select("id").eq("student_id", studentId).limit(1).maybeSingle(),
    db.from("student_priorities").select("student_id").eq("student_id", studentId).maybeSingle(),
  ]);
  const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
  return {
    grade: (p?.grade as number | null) ?? null,
    major: (p?.intended_major as string | null) ?? null,
    career: (p?.career_interest as string | null) ?? null,
    countries: arr(p?.preferred_countries),
    subjects: arr(p?.subjects),
    predicted: (p?.predicted_grades as Record<string, number>) ?? {},
    scores: (p?.test_scores as Record<string, unknown>) ?? {},
    // The JSON list is read-only since Stage 16 (0051 copied it into student_activities); count whichever is larger.
    activities: Math.max(arr(p?.extracurriculars).length, activityRows ?? 0),
    hobbies: arr(p?.hobbies).length,
    achievements: achieved ?? 0,
    compassReleased: Boolean(release),
    priorities: Boolean(priorities),
    testsDone: [...new Set((attempts ?? []).map((a) => (a.assessment_id as string).replace(/-v\d+$/, "")))],
  };
}
