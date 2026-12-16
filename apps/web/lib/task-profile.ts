import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { recordStudentEvent } from "@/lib/student-events";
import { profileKindForTask } from "@/lib/task-profile-map";

// Stage 16 B (item 5): confirmed work goes to the profile. Called only after the
// counsellor's confirm has saved (status complete, confirmed_by set). RLS (0060)
// refuses a task entry unless the task is complete, and the unique index on
// source_task_id keeps it to one entry per task, so a double click or a retry
// cannot make two.

export type PublishResult = { activityId: string | null; skipped?: "not_complete" | "no_section" | "exists" };

export async function publishTaskToProfile(db: SupabaseClient, taskId: string): Promise<PublishResult> {
  const { data: t } = await db.from("tasks")
    .select("id, student_id, title, description, category, vertical, status, confirmed_at, academic_year_id")
    .eq("id", taskId).maybeSingle();
  if (!t || t.status !== "complete") return { activityId: null, skipped: "not_complete" };
  const kind = profileKindForTask({ title: t.title as string, category: t.category as string | null, vertical: t.vertical as string | null });
  if (!kind) return { activityId: null, skipped: "no_section" };
  const { data: had } = await db.from("student_activities").select("id").eq("source_task_id", taskId).maybeSingle();
  if (had) return { activityId: had.id as string, skipped: "exists" };
  const title = String(t.title).trim().slice(0, 160).padEnd(2, ".");
  const { data, error } = await db.from("student_activities").insert({
    student_id: t.student_id, kind, title, source: "task", source_task_id: taskId,
    description: (t.description as string | null)?.slice(0, 1500) ?? null,
    end_date: (t.confirmed_at as string | null)?.slice(0, 10) ?? null,
    ...(t.academic_year_id ? { academic_year_id: t.academic_year_id } : {}),
  }).select("id").single();
  if (error || !data) {
    if (error?.code === "23505") return { activityId: null, skipped: "exists" }; // the other click won
    Sentry.captureException(new Error(error?.message ?? "task profile entry insert returned nothing"), { tags: { feature: "task_profile" } });
    return { activityId: null };
  }
  await recordStudentEvent("task_completed", t.student_id as string, { task_id: taskId, activity_id: data.id, kind }, { db });
  return { activityId: data.id as string };
}

/**
 * The task has left complete. The database trigger (0060) has already removed
 * the entry; this records the event so the scores move, and removes the entry
 * itself too in case the trigger is ever missing.
 */
export async function unpublishTask(db: SupabaseClient, taskId: string, studentId: string): Promise<void> {
  const { data: gone } = await db.from("student_activities").delete().eq("source_task_id", taskId).select("id");
  await recordStudentEvent("task_unconfirmed", studentId, { task_id: taskId, removed: gone?.length ?? 0 }, { db });
}
