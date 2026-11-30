import { createClient } from "@/lib/supabase/server";
import { loadUniversities } from "@/lib/university-data";
import { readRun } from "@/lib/recommendations";
import type { ContextAudience } from "@/lib/student-context";

export async function loadUniversitiesPage(studentId: string, audience: ContextAudience, universityId?: string) {
  const supabase = await createClient();
  const [universities, cached, { data: entries }, { data: profile }] = await Promise.all([
    loadUniversities(supabase, universityId),
    readRun(supabase, studentId, audience),
    supabase.from("shortlist_entries").select("university_name").eq("student_id", studentId),
    supabase.from("student_profiles").select("intended_major, test_scores").eq("user_id", studentId).maybeSingle(),
  ]);
  const scores = (profile?.test_scores ?? {}) as Record<string, string | number>;
  const score = (k: string) => (Number.isFinite(Number(scores[k])) && scores[k] !== "" && k in scores ? Number(scores[k]) : null);
  return { universities, run: cached?.run ?? null, listed: (entries ?? []).map((e) => e.university_name as string), student: { major: (profile?.intended_major as string | null) ?? null, sat: score("SAT"), act: score("ACT") } };
}
