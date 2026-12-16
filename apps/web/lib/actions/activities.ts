"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import { parseActivityForm } from "@/lib/activities";

// Stage 16 B (item 4). RLS (0051 + 0060) decides who may write which entry; these
// actions only shape the input and record the event that re-scores the student.

type R = { error?: string; ok?: boolean };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const refresh = (id: string) => { revalidatePath("/student/profile"); revalidatePath(`/counsellor/students/${id}`); };
/** Add (id null) or edit an entry. The student adds their own; a counsellor adds as 'counsellor'. */
export async function saveActivity(studentId: string, id: string | null, fd: FormData): Promise<R> {
  return once("saveActivity", [studentId, id, fd], async () => {
    if (!UUID.test(studentId) || (id && !UUID.test(id))) return { error: "We couldn't find that." };
    const parsed = parseActivityForm(fd);
    if ("error" in parsed) return parsed;
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const row = parsed.row;
    // Evidence must be one of this student's documents that the caller can read.
    if (row.evidence_document_id) {
      const { data: doc, error } = await db.from("student_documents").select("id").eq("id", row.evidence_document_id as string).eq("student_id", studentId).gt("current_version", 0).maybeSingle();
      if (error || !doc) row.evidence_document_id = null;
    }
    const { data, error } = id
      ? await db.from("student_activities").update(row).eq("id", id).eq("student_id", studentId).select("id")
      : await db.from("student_activities").insert({ ...row, student_id: studentId, source: user.id === studentId ? "student" : "counsellor" }).select("id");
    if (error || !data?.length) return { error: error?.code === "42501" ? error.message : "We couldn't save that." };
    await recordStudentEvent(id ? "activity_updated" : "activity_added", studentId, { activity_id: data[0]!.id, kind: row.kind }, { db });
    refresh(studentId);
    return { ok: true };
  });
}

export async function deleteActivity(studentId: string, id: string): Promise<R> {
  if (!UUID.test(studentId) || !UUID.test(id)) return { error: "We couldn't find that." };
  const db = await createClient();
  const { data, error } = await db.from("student_activities").delete().eq("id", id).eq("student_id", studentId).select("id");
  if (error || !data?.length) return { error: "We couldn't remove that." };
  await recordStudentEvent("activity_removed", studentId, { activity_id: id }, { db });
  refresh(studentId);
  return { ok: true };
}

/** The student's own choice. The database refuses it from anyone else. */
export async function setActivityHidden(id: string, hidden: boolean): Promise<R> {
  if (!UUID.test(id)) return { error: "We couldn't find that." };
  const db = await createClient(); const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data, error } = await db.from("student_activities").update({ hidden_by_student: hidden }).eq("id", id).eq("student_id", user.id).select("id");
  if (error || !data?.length) return { error: "We couldn't change that." };
  await recordStudentEvent(hidden ? "activity_removed" : "activity_added", user.id, { activity_id: id, hidden }, { db });
  refresh(user.id);
  return { ok: true };
}
