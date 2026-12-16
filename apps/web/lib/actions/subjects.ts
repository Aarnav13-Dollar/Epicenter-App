"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import type { ProfileState } from "@/lib/actions/student-profile";

// Stage 11 Prompt 11.6: the student editing their own IB subjects from My
// Profile's Academics card (previously display-only). Same RLS-scoping
// pattern as updateExtracurriculars — the caller can only ever be the
// student themselves.
export async function updateSubjects(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const raw = String(formData.get("subjects") ?? "[]");
  let subjects: unknown[] = [];
  try {
    const parsed = JSON.parse(raw);
    subjects = Array.isArray(parsed) ? parsed : [];
  } catch {
    return { error: "Something went wrong reading your subjects." };
  }

  const { error } = await supabase
    .from("student_profiles")
    .update({ subjects })
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  await recordStudentEvent("profile_updated", user.id, { fields: ["subjects"] }, { db: supabase });
  revalidatePath("/student/profile");
  return { savedAt: Date.now() };
}
