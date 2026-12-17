"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseFundingProfile } from "@/lib/funding-profile";
import { recordStudentEvent } from "@/lib/student-events";
import type { ProfileState } from "@/lib/actions/student-profile";

// Stage 17: a student saves their own funding answers (citizenships, residency,
// family income band, prestige priority, career goal). RLS (sp_update) is the
// real boundary; this only ever writes the signed-in student's own row.
export async function updateFundingProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const parsed = parseFundingProfile(formData);
  if ("error" in parsed) return { error: parsed.error };
  const fields = Object.keys(parsed.update);
  if (!fields.length) return { savedAt: Date.now() };

  const { error } = await supabase.from("student_profiles").update(parsed.update).eq("user_id", user.id);
  if (error) return { error: error.message };

  // Field names only: the answers themselves never go into the event log.
  await recordStudentEvent("profile_updated", user.id, { fields }, { db: supabase });
  revalidatePath("/student/profile");
  revalidatePath("/student/universities");
  return { savedAt: Date.now() };
}
