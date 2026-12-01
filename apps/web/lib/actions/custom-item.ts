"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
import { OPP_SUBJECTS, todayIST, VERTICALS } from "@/lib/opportunity-view";
import { placeItem, seasonTitle } from "@/lib/roadmap-placement";

export type CustomState = { error?: string; ok?: boolean; milestone?: string; saved?: boolean };
/** A counsellor's own idea, straight onto the student's roadmap as not started. RLS limits it to their caseload. */
export async function createCustomItem(studentId: string, fd: FormData): Promise<CustomState> {
  return once("createCustomItem", [studentId, fd], async () => {
    const s = (k: string) => String(fd.get(k) ?? "").trim();
    const title = s("title").slice(0, 160); const vertical = s("vertical"); const ib = s("ib_link"); const due = s("due_date"); const description = s("description").slice(0, 2000);
    if (title.length < 3) return { error: "Give it a title." };
    if (!(vertical in VERTICALS)) return { error: "Choose an area." };
    if (ib && !["CAS", "EE", "IA", "TOK"].includes(ib)) return { error: "Choose an IB link from the list." };
    if (due && !/^20\d\d-\d\d-\d\d$/.test(due)) return { error: "Enter the deadline as a date." };
    const hours = Number(s("effort_hours") || 20);
    if (!Number.isInteger(hours) || hours < 1 || hours > 1000) return { error: "Enter the effort in hours." };
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const [{ data: p }, { data: ms }, { data: me }] = await Promise.all([db.from("student_profiles").select("grade").eq("user_id", studentId).maybeSingle(), db.from("roadmap_milestones").select("id, title").eq("student_id", studentId), db.from("users").select("school_id").eq("id", user.id).maybeSingle()]);
    if (!p) return { error: "This student isn't on your caseload." };
    const today = todayIST(); const chosen = s("timeframe"); const grade = (p.grade as number | null) ?? null;
    const when = due || (chosen === "summer" ? `${Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 8 ? 1 : 0)}-06-15` : chosen === "next_term" ? nextTerm(today) : null);
    const where = chosen && !due ? placeItem(grade, when, null, ms ?? [], today) : placeItem(grade, when, vertical, ms ?? [], today);
    let milestoneId = where.milestoneId;
    if (!milestoneId) { const { data: m, error } = await db.from("roadmap_milestones").insert({ student_id: studentId, title: where.title, template_source: "profile_builder" }).select("id").single(); if (error) return { error: "You can't change this roadmap." }; milestoneId = m.id as string; }
    const { data: task, error } = await db.from("tasks").insert({ student_id: studentId, milestone_id: milestoneId, title, description: description || null, vertical, ib_link: ib || null, due_date: due || null, category: vertical === "academic" ? "academic" : "ec", assignee: "student", status: "not_started", plan_key: `custom:${crypto.randomUUID()}` }).select("id").single();
    if (error) return { error: "We couldn't add that." };
    await createNotification(db, { userId: studentId, type: "task_assigned", title: `New on your roadmap: ${title}`, ctaLabel: "Go to task", ctaHref: `/student/roadmap#task-${task.id}` });
    let saved = false;
    if (fd.get("save_to_school") === "on" && me?.school_id) {
      const subject = s("subject") in OPP_SUBJECTS ? s("subject") : "economics";
      const { error: e } = await db.from("opportunities").insert({ title, organiser: "Our school", type: vertical === "community_impact" ? "community_project" : "independent_project", vertical, subjects: [subject], grades: [9, 10, 11, 12], india_eligible: true, effort_hours: hours, format: "in_person", self_paced: !due, deadline: due || null, recurring: false, ib_links: ib ? [ib] : [], value_note: description.slice(0, 600) || null, status: "approved", scope: "school", school_id: me.school_id });
      saved = !e;
      if (e && e.code !== "23505") return { ok: true, milestone: where.title, saved: false };
    }
    revalidatePath(`/counsellor/students/${studentId}/plan`); revalidatePath(`/counsellor/students/${studentId}/roadmap`); revalidatePath("/counsellor/opportunities");
    return { ok: true, milestone: where.title, saved };
  });
}
function nextTerm(today: string): string { const now = seasonTitle(11, null, today); const y = Number(today.slice(0, 4)); return now.startsWith("Autumn") ? `${y + 1}-02-15` : now.startsWith("Spring") ? `${y}-06-15` : `${y}-09-15`; }
