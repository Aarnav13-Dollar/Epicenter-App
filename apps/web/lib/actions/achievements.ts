"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import { LEVELS } from "@/lib/achievements";

type R = { error?: string; ok?: boolean };
const refresh = (id: string) => { revalidatePath("/student/profile"); revalidatePath(`/counsellor/students/${id}`); };
const FILES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
/** RLS decides who may write for this student: the student, their counsellor or the head. */
export async function saveAchievement(studentId: string, id: string | null, fd: FormData): Promise<R> {
  return once("saveAchievement", [studentId, id, fd], async () => {
    const s = (k: string) => String(fd.get(k) ?? "").trim();
    const title = s("title").slice(0, 160); const level = s("level"); const date = s("achieved_on");
    if (title.length < 2) return { error: "Give it a title." };
    if (!(level in LEVELS)) return { error: "Choose a level." };
    if (date && Number.isNaN(Date.parse(date))) return { error: "Enter the date." };
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const row: Record<string, unknown> = { title, level, achieved_on: date || null, description: s("description").slice(0, 600) || null };
    const file = fd.get("evidence");
    if (file instanceof File && file.size > 0) {
      if (!FILES.includes(file.type)) return { error: "Upload an image or a PDF." };
      if (user.id !== studentId) return { error: "Only the student can add evidence." };
      const path = `${studentId}/achievements/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      const { error } = await db.storage.from("evidence").upload(path, file, { contentType: file.type });
      if (error) return { error: "We couldn't upload that file. Please try again." };
      row.evidence_path = path;
    }
    const { data, error } = id ? await db.from("achievements").update(row).eq("id", id).eq("student_id", studentId).select("id") : await db.from("achievements").insert({ ...row, student_id: studentId }).select("id");
    if (error || !data?.length) return { error: "We couldn't save that." };
    await recordStudentEvent(id ? "profile_updated" : "achievement_added", studentId, { achievement_id: data[0]!.id, fields: ["achievements"] }, { db });
    refresh(studentId);
    return { ok: true };
  });
}
export async function deleteAchievement(studentId: string, id: string): Promise<R> {
  const db = await createClient();
  const { data, error } = await db.from("achievements").delete().eq("id", id).eq("student_id", studentId).select("id");
  if (error || !data?.length) return { error: "We couldn't remove that." };
  await recordStudentEvent("achievement_removed", studentId, { achievement_id: id }, { db });
  refresh(studentId);
  return { ok: true };
}
/** IB predicted grade per subject, 1 to 7. Only for subjects on the profile. */
export async function savePredictedGrades(studentId: string, grades: Record<string, string>): Promise<R> {
  const db = await createClient();
  const { data: p } = await db.from("student_profiles").select("subjects").eq("user_id", studentId).maybeSingle();
  if (!p) return { error: "We couldn't find that profile." };
  const clean: Record<string, number> = {};
  for (const s of (p.subjects as string[]) ?? []) { const v = grades[s]?.trim(); if (!v) continue; const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 7) return { error: `${s}: enter a grade from 1 to 7.` }; clean[s] = n; }
  const { data, error } = await db.from("student_profiles").update({ predicted_grades: clean }).eq("user_id", studentId).select("user_id");
  if (error || !data?.length) return { error: "You can't change this profile." };
  await recordStudentEvent("profile_updated", studentId, { fields: ["predicted_grades"] }, { db });
  refresh(studentId);
  return { ok: true };
}
