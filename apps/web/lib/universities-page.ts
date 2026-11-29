import { createClient } from "@/lib/supabase/server";
import { loadUniversities } from "@/lib/university-data";
import { readRun } from "@/lib/recommendations";
import type { ContextAudience } from "@/lib/student-context";

export async function loadUniversitiesPage(studentId: string, audience: ContextAudience, universityId?: string) {
  const supabase = await createClient();
  const [universities, cached, { data: entries }] = await Promise.all([
    loadUniversities(supabase, universityId),
    readRun(supabase, studentId, audience),
    supabase.from("shortlist_entries").select("university_name").eq("student_id", studentId),
  ]);
  return { universities, run: cached?.run ?? null, listed: (entries ?? []).map((e) => e.university_name as string) };
}
