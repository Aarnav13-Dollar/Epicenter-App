"use server";

import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { aiEnabled, logAiAction } from "@epicenter/ai";
import { createClient } from "@/lib/supabase/server";
import { normaliseFacts, wordParentReport } from "@/lib/parent-report";

// Stage 16 Agent F (item 12): notification settings, unsubscribe, and the
// counsellor's approve-and-send for the monthly family report.

export type NotifySettings = { in_app_reminders: boolean; email_reminders: boolean; email_digest: boolean; email_reports: boolean };
export type ActionState = { error?: string; ok?: boolean; message?: string };
const DEFAULTS: NotifySettings = { in_app_reminders: true, email_reminders: true, email_digest: true, email_reports: true };
const KEYS = Object.keys(DEFAULTS) as (keyof NotifySettings)[];

export async function getNotificationSettings(): Promise<NotifySettings | null> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from("notification_settings").select("in_app_reminders, email_reminders, email_digest, email_reports").eq("user_id", user.id).maybeSingle();
  return { ...DEFAULTS, ...(data ?? {}) };
}

export async function saveNotificationSettings(next: NotifySettings): Promise<ActionState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const row = Object.fromEntries(KEYS.map((k) => [k, next[k] === true])) as NotifySettings;
  const { error } = await db.from("notification_settings").upsert({ user_id: user.id, ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: "We couldn't save your settings. Please try again." };
  return { ok: true };
}

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(reminder|digest|report)\.[0-9a-f]{64}$/;
/** No login needed: the token is checked by email_unsubscribe() in the database. */
export async function unsubscribeEmail(token: string): Promise<ActionState & { category?: string }> {
  if (!TOKEN.test(token)) return { error: "This link isn't valid. You can change emails from Notifications in Epicenter." };
  const db = await createClient();
  const { data, error } = await db.rpc("email_unsubscribe", { p_token: token });
  if (error || !data) return { error: "This link isn't valid. You can change emails from Notifications in Epicenter." };
  return { ok: true, category: data as string };
}

const reportPaths = (studentId?: string) => { revalidatePath("/counsellor/reports/family"); if (studentId) revalidatePath(`/counsellor/students/${studentId}/plan`); };

/** The only path to a parent: approve_monthly_report() checks the counsellor, consent and settings. */
export async function approveFamilyReport(id: string, body: string): Promise<ActionState> {
  const text = body.trim();
  if (!text || text.length > 3000) return { error: "Write between 1 and 3000 characters." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data, error } = await db.rpc("approve_monthly_report", { p_id: id, p_body: text });
  if (error) return { error: error.message.includes("already sent") ? "This report has already been sent." : "You can't send this report." };
  const n = (data as { parents?: number } | null)?.parents ?? 0;
  const { data: row } = await db.from("monthly_reports").select("student_id").eq("id", id).maybeSingle();
  reportPaths(row?.student_id as string | undefined);
  return { ok: true, message: n ? `Sent to the student and ${n} ${n === 1 ? "parent" : "parents"}.` : "Sent to the student. No parent has agreed to the current consent yet." };
}

/** Saves the counsellor's edits without sending. */
export async function saveFamilyReportDraft(id: string, body: string): Promise<ActionState> {
  const text = body.trim();
  if (!text || text.length > 3000) return { error: "Write between 1 and 3000 characters." };
  const db = await createClient();
  const { data, error } = await db.from("monthly_reports").update({ body: text }).eq("id", id).eq("status", "draft").select("student_id").maybeSingle();
  if (error || !data) return { error: "This draft can't be changed." };
  reportPaths(data.student_id as string);
  return { ok: true, message: "Draft saved." };
}

/** Rebuilds the draft from today's facts (rules text). Edits are replaced, so the UI confirms first. */
export async function rebuildFamilyReport(id: string): Promise<ActionState> {
  const db = await createClient();
  const { data: r } = await db.from("monthly_reports").select("student_id, month, status").eq("id", id).maybeSingle();
  if (!r || r.status !== "draft") return { error: "This draft can't be rebuilt." };
  const { error } = await db.rpc("generate_monthly_report", { p_student: r.student_id, p_month: r.month, p_as_of: null, p_overwrite: true });
  if (error) return { error: "We couldn't rebuild this draft." };
  reportPaths(r.student_id as string);
  return { ok: true };
}

/** Optional Gemini wording, only when the parent_report feature is on. The counsellor still edits and approves. */
export async function rewordFamilyReport(id: string): Promise<ActionState> {
  if (!aiEnabled("parent_report")) return { error: "AI wording is off. The rules draft is ready to edit." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data: r } = await db.from("monthly_reports").select("student_id, month, status, facts, body").eq("id", id).maybeSingle();
  if (!r || r.status !== "draft") return { error: "This draft can't be changed." };
  let text: string | null = null;
  try { text = await wordParentReport(normaliseFacts(r.facts), r.body as string); }
  catch (err) { Sentry.captureException(err, { tags: { ai_feature: "parent_report" } }); return { error: "AI wording isn't available just now. The rules draft is unchanged." }; }
  if (!text) return { error: "The AI wording didn't match the facts, so we kept the rules draft." };
  const { error } = await db.from("monthly_reports").update({ body: text, ai_used: true }).eq("id", id).eq("status", "draft");
  if (error) return { error: "We couldn't save the new wording." };
  await logAiAction(db, { feature: "parent_report", studentId: r.student_id as string, actorId: user.id, inputRef: id, outputText: text }).catch((e) => Sentry.captureException(e));
  reportPaths(r.student_id as string);
  return { ok: true };
}
