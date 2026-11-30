"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function startAttempt(assessmentId: string): Promise<{ error?: string; attemptId?: string; expiresAt?: string | null }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data: open } = await db.from("assessment_attempts").select("id, expires_at").eq("student_id", user.id).eq("assessment_id", assessmentId).eq("status", "in_progress").maybeSingle();
  if (open) return { attemptId: open.id as string, expiresAt: open.expires_at as string | null };
  const { data, error } = await db.from("assessment_attempts").insert({ student_id: user.id, assessment_id: assessmentId }).select("id, expires_at").single();
  if (error) return { error: "We couldn't start that just now. Please try again." };
  return { attemptId: data.id as string, expiresAt: data.expires_at as string | null };
}

export async function saveAnswers(attemptId: string, answers: Record<string, string>): Promise<{ error?: string }> {
  const rows = Object.entries(answers).filter(([, v]) => v.trim()).map(([item_id, value]) => ({ attempt_id: attemptId, item_id, value: value.slice(0, 4000), updated_at: new Date().toISOString() }));
  if (!rows.length) return {};
  const db = await createClient();
  const { error } = await db.from("assessment_responses").upsert(rows, { onConflict: "attempt_id,item_id" });
  return error ? { error: "We couldn't save that. Check your connection and try again." } : {};
}

export async function finishAttempt(attemptId: string): Promise<{ error?: string; ok?: boolean }> {
  const db = await createClient();
  const { error } = await db.rpc("complete_assessment", { target: attemptId });
  if (error) return { error: error.message.includes("unanswered") ? "A few questions are still blank. Go back and finish them." : "We couldn't hand that in. Please try again." };
  revalidatePath("/student/assessments");
  return { ok: true };
}
