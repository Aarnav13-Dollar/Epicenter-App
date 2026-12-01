"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canTransition, TASK_MODEL, type TaskStatus } from "@/lib/tick-then-confirm";
import { moveError } from "@/lib/move-error";

const TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
/** The student's own record. It confirms nothing: a roadmap task still needs the counsellor. */
export async function trackOpportunity(id: string, status: "interested" | "registered" | "completed" | null, fd?: FormData): Promise<{ error?: string }> {
  if (!/^[0-9a-f-]{36}$/.test(id) || (status && !["interested", "registered", "completed"].includes(status))) return { error: "We couldn't find that." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  if (!status) { const { error } = await db.from("opportunity_tracking").delete().eq("student_id", user.id).eq("opportunity_id", id); return error ? { error: "We couldn't save that." } : {}; }
  const file = fd?.get("evidence"); let path: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (!TYPES.includes(file.type)) return { error: "Upload an image or a PDF." };
    path = `${user.id}/opp-${id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    const { error } = await db.storage.from("evidence").upload(path, file, { contentType: file.type });
    if (error) return { error: "We couldn't upload that file. Please try again." };
  }
  const { error } = await db.from("opportunity_tracking").upsert({ student_id: user.id, opportunity_id: id, status, ...(path ? { evidence_path: path } : {}), updated_at: new Date().toISOString() });
  if (error) return { error: "We couldn't save that." };
  if (status === "completed") {
    const { data: task } = await db.from("tasks").select("id, status").eq("student_id", user.id).eq("plan_key", `opp:${id}`).maybeSingle();
    if (task && canTransition(TASK_MODEL, task.status as TaskStatus, "pending_review", "student")) {
      await db.from("tasks").update({ status: "pending_review", pending_review_at: new Date().toISOString(), ...(path ? { evidence_url: path } : {}) }).eq("id", task.id);
      revalidatePath("/student/roadmap");
    }
  }
  return {};
}
/** Changes which milestone one of the student's own added items sits under. */
export async function moveTask(taskId: string, milestoneId: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data: m } = await db.from("roadmap_milestones").select("id").eq("id", milestoneId).eq("student_id", user.id).maybeSingle();
  if (!m) return { error: moveError };
  const { data, error } = await db.from("tasks").update({ milestone_id: milestoneId }).eq("id", taskId).eq("student_id", user.id).not("plan_key", "is", null).neq("status", "complete").select("id");
  if (error || !data?.length) return { error: moveError };
  revalidatePath("/student/roadmap");
  return {};
}
