"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { REPORT_KINDS } from "@/lib/student-reports";

type R = { error?: string; ok?: boolean };
const FILES: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const refresh = (id: string) => { revalidatePath(`/counsellor/reports/${id}`); revalidatePath("/counsellor/reports"); };
export async function uploadReport(studentId: string, fd: FormData): Promise<R> {
  return once("uploadReport", [studentId, fd], async () => {
    const s = (k: string) => String(fd.get(k) ?? "").trim(); const file = fd.get("file");
    if (!(s("kind") in REPORT_KINDS) || !/^20\d\d-\d\d$/.test(s("academic_year"))) return { error: "Choose a year and a kind of report." };
    if (s("title").length < 2) return { error: "Give it a title." };
    if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
    const ext = FILES[file.type]; if (!ext) return { error: "Upload a PDF or an image." };
    if (file.size > 20 * 1024 * 1024) return { error: "Keep the file under 20 MB." };
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const path = `${studentId}/${crypto.randomUUID()}.${ext}`;
    const { error: up } = await db.storage.from("student-reports").upload(path, file, { contentType: file.type });
    if (up) return { error: "We couldn't upload that file." };
    const { error } = await db.from("student_reports").insert({ student_id: studentId, academic_year: s("academic_year"), kind: s("kind"), title: s("title").slice(0, 120), storage_path: path, uploaded_by: user.id });
    if (error) return { error: "This student isn't on your caseload." };
    refresh(studentId);
    return { ok: true };
  });
}
export async function shareReport(studentId: string, id: string, who: "student" | "family", on: boolean): Promise<R> {
  const db = await createClient();
  const { data, error } = await db.from("student_reports").update(who === "student" ? { shared_with_student: on } : { shared_with_family: on }).eq("id", id).eq("student_id", studentId).select("id");
  if (error || !data?.length) return { error: error?.message.includes("letters") ? "Letters of recommendation are confidential." : "We couldn't change that." };
  refresh(studentId);
  return { ok: true };
}
