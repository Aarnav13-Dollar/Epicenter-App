"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
import { isLinkedInUrl } from "@/lib/alumni";

export type AlumniState = { error?: string; ok?: boolean };

export async function requestBuddy(alumniId: string, reason: string): Promise<AlumniState> {
  return once("requestBuddy", [alumniId, reason], () => requestBuddyOnce(alumniId, reason));
}
async function requestBuddyOnce(alumniId: string, reason: string): Promise<AlumniState> {
  const text = reason.trim();
  if (!text) return { error: "Tell your counsellor briefly why you'd like this buddy." };
  if (text.length > 500) return { error: "Keep it under 500 characters." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  // RLS allows only a student, for themselves, as pending.
  const { error } = await supabase.from("buddy_requests").insert({ student_id: user.id, alumni_id: alumniId, reason: text });
  if (error) return { error: error.code === "23505" ? "You've already asked for this buddy." : "We couldn't send that request. Please try again." };
  revalidatePath("/student/alumni");
  return { ok: true };
}

export async function decideBuddyRequest(id: string, decision: "approved" | "declined"): Promise<AlumniState> {
  if (decision !== "approved" && decision !== "declined") return { error: "Choose approve or decline." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data, error } = await supabase.from("buddy_requests")
    .update({ status: decision, decided_by: user.id, decided_at: new Date().toISOString() })
    .eq("id", id).eq("status", "pending").select("student_id").maybeSingle();
  if (error || !data) return { error: "That request has already been decided, or isn't on your caseload." };
  await createNotification(supabase, {
    userId: data.student_id as string, type: "buddy_decision",
    title: decision === "approved" ? "Your alumni buddy request was approved" : "Your alumni buddy request wasn't approved this time",
    body: decision === "approved" ? "Your counsellor will arrange the introduction." : "Speak to your counsellor if you'd like another suggestion.",
    ctaLabel: "View alumni", ctaHref: "/student/alumni",
  });
  revalidatePath("/counsellor/alumni");
  return { ok: true };
}

export async function saveAlumni(id: string | null, fd: FormData): Promise<AlumniState> {
  return once("saveAlumni", [id, fd], () => saveAlumniOnce(id, fd));
}
async function saveAlumniOnce(id: string | null, fd: FormData): Promise<AlumniState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const grad = Number(s("indus_graduation_year"));
  const cls = Number(s("class_year"));
  if (!s("full_name") || !s("university_name") || !s("course") || !s("country")) return { error: "Name, university, course and country are required." };
  if (![grad, cls].every((y) => Number.isInteger(y) && y >= 1990 && y <= 2050)) return { error: "Enter valid four-digit years." };
  const linkedin = s("linkedin_url");
  if (linkedin && !isLinkedInUrl(linkedin)) return { error: "Use a full https://www.linkedin.com/in/ link, or leave it blank." };
  const supabase = await createClient();
  const { data: uni } = await supabase.from("universities").select("id").eq("name", s("university_name")).limit(1).maybeSingle();
  const row = {
    full_name: s("full_name"), indus_graduation_year: grad, class_year: cls, university_name: s("university_name"), university_id: uni?.id ?? null,
    course: s("course"), country: s("country"), current_position: s("current_position") || null, linkedin_url: linkedin || null, bio: s("bio") || null,
    open_to_mentoring: fd.get("open_to_mentoring") === "on", is_published: fd.get("is_published") === "on",
    help_topics: s("help_topics").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8),
  };
  const { data, error } = id
    ? await supabase.from("alumni_profiles").update(row).eq("id", id).select("id")
    : await supabase.from("alumni_profiles").insert(row).select("id");
  if (error) return { error: error.message.includes("alumni_demo_no_linkedin") ? "Demo profiles can't carry a LinkedIn link." : "We couldn't save that profile." };
  if (!data?.length) return { error: "You don't have permission to edit alumni profiles." };
  revalidatePath("/counsellor/alumni");
  return { ok: true };
}
