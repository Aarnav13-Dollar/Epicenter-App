"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { loadPlan } from "@/lib/profile-builder";
import { placeItem } from "@/lib/roadmap-placement";
import { todayIST } from "@/lib/opportunity-view";

export type PBState = { error?: string; ok?: boolean; message?: string };
const paths = (id: string) => { revalidatePath("/student/builder"); revalidatePath(`/counsellor/students/${id}/plan`); };
const KEY = /^(opp:[0-9a-f-]{36}|act:[a-z-]{1,40})$/;

/** Placed by timeframe and area. The roadmap is where the student can move it. */
export async function addToMyPlan(itemKey: string): Promise<PBState & { milestone?: string }> {
  if (!KEY.test(itemKey)) return { error: "We couldn't find that." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const oppId = itemKey.startsWith("opp:") ? itemKey.slice(4) : null;
  const [{ data: p }, { data: ms }, { data: plan }, { data: o }] = await Promise.all([
    db.from("student_profiles").select("grade").eq("user_id", user.id).maybeSingle(), db.from("roadmap_milestones").select("id, title").eq("student_id", user.id),
    db.from("profile_plans").select("content").eq("student_id", user.id).maybeSingle(), oppId ? db.from("opportunities").select("deadline, vertical").eq("id", oppId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const item = (plan?.content as { items?: { key: string; date: string | null; vertical: string }[] } | null)?.items?.find((i) => i.key === itemKey);
  const where = placeItem((p?.grade as number | null) ?? null, (o?.deadline as string | null) ?? item?.date ?? null, (o?.vertical as string | null) ?? item?.vertical ?? null, ms ?? [], todayIST());
  const { error } = await db.rpc("add_plan_item", { item_key: itemKey, milestone_title: where.title, milestone: where.milestoneId });
  if (error) return { error: error.message.includes("no longer") ? "That opportunity isn't available any more. Refresh your plan." : "We couldn't add that just now. Please try again." };
  revalidatePath("/student/roadmap"); paths(user.id);
  return { ok: true, milestone: where.title };
}
export async function refreshPlan(studentId: string): Promise<PBState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  // RLS decides whose plan this is: anyone else's profile is simply not visible.
  const { data: visible } = await db.from("student_profiles").select("user_id").eq("user_id", studentId).maybeSingle();
  if (!visible) return { error: "You can't refresh this plan." };
  try { const r = await loadPlan(db, studentId, { ai: true, actorId: user.id }); if (r.locked) return { error: "Finish one assessment first." }; }
  catch (err) { Sentry.captureException(err, { tags: { feature: "profile_plan" } }); return { error: "We couldn't refresh the plan. Please try again." }; }
  paths(studentId);
  return { ok: true };
}
export async function overridePlan(studentId: string, itemKey: string, action: "pin" | "remove" | "add", on: boolean): Promise<PBState> {
  if (!KEY.test(itemKey) || !["pin", "remove", "add"].includes(action)) return { error: "We couldn't find that." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const del = (a: string) => db.from("plan_overrides").delete().eq("student_id", studentId).eq("item_key", itemKey).eq("action", a);
  if (on) {
    const { error } = await db.from("plan_overrides").insert({ student_id: studentId, item_key: itemKey, action, created_by: user.id });
    if (error && error.code !== "23505") return { error: "You can't change this plan." };
    if (action === "add" || action === "pin") await del("remove"); else { await del("pin"); await del("add"); }
  } else { const { error } = await del(action); if (error) return { error: "You can't change this plan." }; }
  paths(studentId);
  return { ok: true };
}

/**
 * Stage 16 F: facts are built in the database (generate_monthly_report, 0082)
 * from roadmap tasks and family-released notes only. The draft is rules text;
 * optional AI wording lives in the review queue. Saved as a draft.
 */
export async function draftMonthlyReport(studentId: string): Promise<PBState> {
  return once("draftMonthlyReport", [studentId], () => draftMonthlyReportOnce(studentId));
}
async function draftMonthlyReportOnce(studentId: string): Promise<PBState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { error } = await db.rpc("generate_monthly_report", { p_student: studentId, p_month: todayIST(), p_as_of: null, p_overwrite: true });
  if (error) return { error: error.message.includes("already sent") ? "This month's report has already been released." : "We couldn't save the draft." };
  paths(studentId); revalidatePath("/counsellor/reports/family");
  return { ok: true };
}
/** Approval sends it: to the student, and to parents with consent to the current text (approve_monthly_report). */
export async function releaseMonthlyReport(id: string, body: string): Promise<PBState> {
  const text = body.trim();
  if (!text || text.length > 3000) return { error: "Write between 1 and 3000 characters." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { error } = await db.rpc("approve_monthly_report", { p_id: id, p_body: text });
  if (error) return { error: "That report has already been released, or isn't on your caseload." };
  const { data } = await db.from("monthly_reports").select("student_id").eq("id", id).maybeSingle();
  if (data) paths(data.student_id as string);
  revalidatePath("/counsellor/reports/family");
  return { ok: true };
}
