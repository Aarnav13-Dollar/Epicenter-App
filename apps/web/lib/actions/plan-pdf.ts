"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
import { planHash, planPdfData } from "@/lib/plan-pdf-data";

/** Staff only: the insert policy refuses everyone else. Approves exactly what was on screen. */
export async function approvePlanVersion(studentId: string, seen: string): Promise<{ error?: string; ok?: boolean }> {
  return once("approvePlanVersion", [studentId, seen], async () => {
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const data = await planPdfData(db, studentId);
    if (!data) return { error: "The plan opens after one assessment." };
    const hash = planHash(data);
    if (hash !== seen) return { error: "The plan has changed since you opened it. Refresh and look again before approving." };
    const { error } = await db.from("profile_plan_versions").insert({ student_id: studentId, term: data.term, snapshot: data, content_hash: hash, approved_by: user.id });
    if (error) return { error: "You can't approve this plan." };
    await createNotification(db, { userId: studentId, type: "plan_approved", title: "Your Profile Plan is approved", body: "You can download it now.", ctaLabel: "Download", ctaHref: "/student/builder#plan-pdf" });
    revalidatePath(`/counsellor/students/${studentId}/plan`); revalidatePath("/student/builder");
    return { ok: true };
  });
}
