"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Stage 17: put a verified scholarship's deadline on the student's roadmap.
// add_scholarship_deadline (migration 0091) checks the caller (the student, their
// counsellor or the head) and the scholarship, and is idempotent.
export async function addScholarshipDeadline(studentId: string, scholarshipId: string): Promise<{ ok?: true; error?: string }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { error } = await db.rpc("add_scholarship_deadline", { p_student: studentId, p_scholarship: scholarshipId });
  if (error) return { error: error.message.includes("deadline") ? "This scholarship has no fixed deadline on record." : "We couldn't add that to the roadmap." };
  revalidatePath("/student/roadmap");
  revalidatePath(`/counsellor/students/${studentId}/roadmap`);
  return { ok: true };
}
