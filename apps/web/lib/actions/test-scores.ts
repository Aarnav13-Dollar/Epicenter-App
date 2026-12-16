"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import type { ProfileState } from "@/lib/actions/student-profile";

// Stage 11 Prompt 11.7: student_profiles.test_scores already existed and
// already displayed as pills on My Profile, but nothing let a student enter
// it. This only ever touches the SAT/ACT/GPA keys it owns — any other key
// already in the jsonb blob (e.g. a counsellor-entered TOEFL score from the
// seed fixtures) is read back and preserved untouched.
export async function updateTestScores(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: existing, error: readError } = await supabase
    .from("student_profiles")
    .select("test_scores")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) return { error: readError.message };

  const scores: Record<string, string | number> = {
    ...((existing?.test_scores as Record<string, string | number> | null) ?? {}),
  };

  const sat = String(formData.get("sat") ?? "").trim();
  const act = String(formData.get("act") ?? "").trim();
  const gpa = String(formData.get("gpa") ?? "").trim();
  const gpaScale = String(formData.get("gpa_scale") ?? "4.0");

  if (sat) scores.SAT = Number(sat);
  else delete scores.SAT;

  if (act) scores.ACT = Number(act);
  else delete scores.ACT;

  if (gpa) scores.GPA = `${gpa}/${gpaScale}`;
  else delete scores.GPA;

  const { error } = await supabase
    .from("student_profiles")
    .update({ test_scores: scores })
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  await recordStudentEvent("profile_updated", user.id, { fields: ["test_scores"] }, { db: supabase });
  revalidatePath("/student/profile");
  return { savedAt: Date.now() };
}
