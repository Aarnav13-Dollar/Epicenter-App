"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { draftReport, logAiAction, type ReportFacts } from "@epicenter/ai";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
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

const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
/** Facts come from confirmed tasks and the plan; AI only phrases them. Saved as a draft. */
export async function draftMonthlyReport(studentId: string): Promise<PBState> {
  return once("draftMonthlyReport", [studentId], () => draftMonthlyReportOnce(studentId));
}
async function draftMonthlyReportOnce(studentId: string): Promise<PBState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const today = todayIST(); const from = monthStart(today);
  const [{ data: tasks }, r] = await Promise.all([db.from("tasks").select("title, status, due_date, confirmed_at").eq("student_id", studentId), loadPlan(db, studentId)]);
  if (r.locked) return { error: "The plan opens once the student has finished one assessment." };
  const t = (tasks ?? []) as { title: string; status: string; due_date: string | null; confirmed_at: string | null }[];
  const facts: ReportFacts = {
    month: new Date(`${from}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
    done: t.filter((x) => x.status === "complete" && x.confirmed_at && x.confirmed_at.slice(0, 10) >= from).map((x) => x.title).slice(0, 8),
    inProgress: t.filter((x) => x.status === "in_progress" || x.status === "pending_review").map((x) => x.title).slice(0, 6),
    next: [...t.filter((x) => x.status !== "complete" && x.due_date && x.due_date >= today).map((x) => ({ title: x.title, date: x.due_date })), ...r.plan.items.filter((i) => i.horizon === "now" && !r.accepted.some((a) => a.plan_key === i.key)).map((i) => ({ title: i.title, date: i.dateKind === "deadline" ? i.date : null }))]
      .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9")).slice(0, 5),
  };
  const { text, ai } = await draftReport(facts);
  const { data: have } = await db.from("monthly_reports").select("id, status").eq("student_id", studentId).eq("month", from).maybeSingle();
  if (have?.status === "released") return { error: "This month's report has already been released." };
  const row = { facts, body: text, ai_used: ai };
  const { error } = have ? await db.from("monthly_reports").update(row).eq("id", have.id) : await db.from("monthly_reports").insert({ ...row, student_id: studentId, month: from, created_by: user.id });
  if (error) return { error: "We couldn't save the draft." };
  if (ai) await logAiAction(db, { feature: "monthly_report", studentId, actorId: user.id, inputRef: from, outputText: text }).catch((e) => Sentry.captureException(e));
  paths(studentId);
  return { ok: true };
}
export async function releaseMonthlyReport(id: string, body: string): Promise<PBState> {
  const text = body.trim();
  if (!text || text.length > 3000) return { error: "Write between 1 and 3000 characters." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data, error } = await db.from("monthly_reports").update({ body: text, status: "released", released_by: user.id, released_at: new Date().toISOString() }).eq("id", id).eq("status", "draft").select("student_id").maybeSingle();
  if (error || !data) return { error: "That report has already been released, or isn't on your caseload." };
  await createNotification(db, { userId: data.student_id as string, type: "monthly_report", title: "Your monthly report is ready", ctaLabel: "Read it", ctaHref: "/student/builder#reports" });
  paths(data.student_id as string);
  return { ok: true };
}
