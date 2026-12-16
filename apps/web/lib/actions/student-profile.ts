"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";

// `savedAt` changes on every successful save so the UI reacts to each save (not
// just the first — a boolean effect dependency only fires once).
export type ProfileState = { error?: string; savedAt?: number };

// Update a student's core profile fields. RLS-scoped: only the student's assigned
// counsellor (or admin) can update — a bug here can't bypass the DB policy.
export async function updateStudentProfile(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const studentId = String(formData.get("studentId") ?? "");
  if (!studentId) return { error: "Missing student." };

  const preferred = String(formData.get("preferred_countries") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const supabase = await createClient();
  const { error } = await supabase
    .from("student_profiles")
    .update({
      intended_major: String(formData.get("intended_major") ?? "").trim() || null,
      career_interest: String(formData.get("career_interest") ?? "").trim() || null,
      preferred_countries: preferred,
    })
    .eq("user_id", studentId);

  if (error) return { error: error.message };

  await recordStudentEvent("profile_updated", studentId, { fields: ["intended_major", "career_interest", "preferred_countries"] }, { db: supabase });
  revalidatePath(`/counsellor/students/${studentId}`);
  return { savedAt: Date.now() };
}

// Stage 11 Prompt 11.5: the student editing their OWN extracurriculars from
// My Profile (distinct from updateStudentProfile above, which is the
// counsellor-side edit and revalidates a different route). RLS's sp_update
// policy already allows `user_id = auth.uid()`, so this is just scoped to
// the caller rather than trusting a studentId from the form.
export async function updateExtracurriculars(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const raw = String(formData.get("extracurriculars") ?? "[]");
  let extracurriculars: unknown[] = [];
  try {
    const parsed = JSON.parse(raw);
    extracurriculars = Array.isArray(parsed) ? parsed : [];
  } catch {
    return { error: "Something went wrong reading your activities." };
  }

  const { error } = await supabase
    .from("student_profiles")
    // A manual edit supersedes whatever AI extraction (if any, from before
    // Stage 10 removed that flow) originally populated this — the badge
    // shouldn't stay on content the student has since hand-edited.
    .update({ extracurriculars, extracurriculars_ai_extracted: false })
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  await recordStudentEvent("profile_updated", user.id, { fields: ["extracurriculars"] }, { db: supabase });
  revalidatePath("/student/profile");
  return { savedAt: Date.now() };
}
