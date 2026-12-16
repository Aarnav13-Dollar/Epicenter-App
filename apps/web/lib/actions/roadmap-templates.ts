"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import { todayIST } from "@/lib/opportunity-view";
import { assignError, parseContent, roadmapToTemplate, taskCount, type Overlap, type TemplateContent } from "@/lib/roadmap-templates";
import { loadPool, loadTemplate, overlapsFor } from "@/lib/roadmap-template-data";

// Stage 16 Agent C (item 6). Templates are shared across the counselling team;
// RLS (0065) decides who may edit. Assignment and undo run in SECURITY INVOKER
// functions (0066), so the caller's own task/milestone RLS bounds every write.

export type TemplateState = { error?: string; ok?: boolean; id?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const refresh = (id?: string) => { revalidatePath("/counsellor/roadmap-templates"); if (id) revalidatePath(`/counsellor/roadmap-templates/${id}`); };

async function staff() {
  const db = await createClient(); const { data: { user } } = await db.auth.getUser();
  if (!user) return { db, user: null, role: null } as const;
  const { data } = await db.from("users").select("role").eq("id", user.id).maybeSingle();
  return { db, user, role: (data?.role as string | undefined) ?? null } as const;
}
const isStaff = (r: string | null) => r === "counsellor" || r === "head_of_counselling";

export async function saveTemplate(input: { id?: string; title: string; description?: string | null; content: unknown }): Promise<TemplateState> {
  return once("saveTemplate", [input], async () => {
    const { db, user, role } = await staff();
    if (!user) return { error: "Please sign in again." };
    if (!isStaff(role)) return { error: "Only counsellors can edit templates." };
    const title = input.title.trim().slice(0, 120);
    if (title.length < 2) return { error: "Give the template a name." };
    const parsed = parseContent(input.content); if (!parsed.ok) return { error: parsed.error };
    const row = { title, description: input.description?.trim().slice(0, 600) || null, content: parsed.content };
    if (input.id) {
      if (!UUID.test(input.id)) return { error: "That template isn't available." };
      const { data, error } = await db.from("roadmap_templates").update({ ...row, updated_by: user.id, updated_at: new Date().toISOString() }).eq("id", input.id).select("id").maybeSingle();
      if (error || !data) return { error: "Only the counsellor who made this template, or the head of counselling, can change it." };
      refresh(input.id); return { ok: true, id: input.id };
    }
    const { data, error } = await db.from("roadmap_templates").insert({ ...row, created_by: user.id }).select("id").single();
    if (error || !data) { Sentry.captureException(new Error(error?.message ?? "template insert"), { tags: { feature: "roadmap_templates" } }); return { error: "We couldn't save that template." }; }
    refresh(); return { ok: true, id: data.id as string };
  });
}

export async function archiveTemplate(id: string, archived: boolean): Promise<TemplateState> {
  const { db, user } = await staff();
  if (!user) return { error: "Please sign in again." };
  if (!UUID.test(id)) return { error: "That template isn't available." };
  const { data } = await db.from("roadmap_templates").update({ archived_at: archived ? new Date().toISOString() : null, updated_by: user.id, updated_at: new Date().toISOString() }).eq("id", id).select("id").maybeSingle();
  if (!data) return { error: "Only the counsellor who made this template, or the head of counselling, can archive it." };
  refresh(id); return { ok: true, id };
}

/** "Save as template" from a student's roadmap. Only the plan is copied: titles, categories, days from today, descriptions. */
export async function saveRoadmapAsTemplate(studentId: string, title: string): Promise<TemplateState> {
  return once("saveRoadmapAsTemplate", [studentId, title], async () => {
    const { db, user, role } = await staff();
    if (!user) return { error: "Please sign in again." };
    if (!isStaff(role) || !UUID.test(studentId)) return { error: "Only counsellors can save templates." };
    const name = title.trim().slice(0, 120); if (name.length < 2) return { error: "Give the template a name." };
    const [{ data: ms }, { data: ts }] = await Promise.all([
      db.from("roadmap_milestones").select("id, title").eq("student_id", studentId).order("title"),
      db.from("tasks").select("title, category, due_date, milestone_id, description").eq("student_id", studentId).order("due_date", { nullsFirst: false }),
    ]);
    const content = roadmapToTemplate((ms ?? []) as { id: string; title: string }[], (ts ?? []) as never[], todayIST());
    if (!taskCount(content)) return { error: "This roadmap has no tasks to save yet." };
    const { data, error } = await db.from("roadmap_templates").insert({ title: name, content, source_student_id: studentId, created_by: user.id }).select("id").single();
    if (error || !data) return { error: "We couldn't save that template." };
    refresh(); return { ok: true, id: data.id as string };
  });
}

export interface PreviewRow { id: string; name: string; overlaps: Overlap[] }
export type PreviewState = { error?: string; students?: PreviewRow[]; outside?: string[]; tasksEach?: number };

/** The preview step: who gets it, and which of them already have overlapping tasks. Writes nothing. */
export async function previewAssignment(templateId: string, studentIds: string[]): Promise<PreviewState> {
  const { db, user, role } = await staff();
  if (!user) return { error: "Please sign in again." };
  if (!isStaff(role)) return { error: "Only counsellors can assign a roadmap." };
  const ids = [...new Set(studentIds.filter((x) => UUID.test(x)))].slice(0, 300);
  if (!ids.length) return { error: "Choose at least one student." };
  const t = UUID.test(templateId) ? await loadTemplate(db, templateId) : null;
  if (!t || t.archived_at) return { error: "That template isn't available any more." };
  const { pool } = await loadPool(db); const names = new Map(pool.map((s) => [s.id, s.name]));
  const inside = ids.filter((x) => names.has(x)); const outside = ids.filter((x) => !names.has(x));
  const overlaps = await overlapsFor(db, t.content, inside);
  return { students: inside.map((id) => ({ id, name: names.get(id)!, overlaps: overlaps.get(id) ?? [] })), outside, tasksEach: taskCount(t.content) };
}

export type AssignState = { error?: string; ok?: boolean; assignmentId?: string; students?: number; tasks?: number };

export async function assignTemplate(templateId: string, studentIds: string[], opts: { skipOverlaps?: boolean; start?: string } = {}): Promise<AssignState> {
  return once("assignTemplate", [templateId, studentIds, opts], async () => {
    const { db, user, role } = await staff();
    if (!user) return { error: "Please sign in again." };
    if (!isStaff(role)) return { error: "Only counsellors can assign a roadmap." };
    const ids = [...new Set(studentIds.filter((x) => UUID.test(x)))].slice(0, 300);
    if (!ids.length) return { error: "Choose at least one student." };
    const t = UUID.test(templateId) ? await loadTemplate(db, templateId) : null;
    if (!t || t.archived_at) return { error: "That template isn't available any more." };
    const start = opts.start && /^20\d\d-\d\d-\d\d$/.test(opts.start) && !Number.isNaN(Date.parse(opts.start)) ? opts.start : todayIST();
    let skip: Record<string, string[]> = {};
    if (opts.skipOverlaps) skip = Object.fromEntries([...(await overlapsFor(db, t.content, ids))].map(([id, o]) => [id, o.map((x) => x.key)]));
    const { data, error } = await db.rpc("assign_roadmap_template", { p_template: templateId, p_students: ids, p_start: start, p_skip: skip });
    if (error || !data) return { error: assignError(error?.message) };
    const r = data as { assignment_id: string; students: number; tasks: number };
    await Promise.all(ids.map((id) => recordStudentEvent("roadmap_assigned", id, { template_id: templateId, assignment_id: r.assignment_id }, { db })));
    refresh(templateId); for (const id of ids) revalidatePath(`/counsellor/students/${id}/roadmap`);
    return { ok: true, assignmentId: r.assignment_id, students: r.students, tasks: r.tasks };
  });
}

export type UndoState = { error?: string; ok?: boolean; removed?: number; kept?: { task_id: string; student_id: string; title: string; status: string }[] };

/** Within 24 hours. Tasks a student has started or submitted are kept and listed. */
export async function undoAssignment(assignmentId: string): Promise<UndoState> {
  return once("undoAssignment", [assignmentId], async () => {
    const { db, user } = await staff();
    if (!user) return { error: "Please sign in again." };
    if (!UUID.test(assignmentId)) return { error: "That assignment isn't available." };
    const { data: a } = await db.from("roadmap_assignments").select("student_ids, template_id").eq("id", assignmentId).maybeSingle();
    const { data, error } = await db.rpc("undo_roadmap_assignment", { p_assignment: assignmentId });
    if (error || !data) return { error: assignError(error?.message) };
    const r = data as { removed: number; kept: UndoState["kept"] };
    await Promise.all(((a?.student_ids as string[] | undefined) ?? []).map((id) => recordStudentEvent("roadmap_unassigned", id, { assignment_id: assignmentId, template_id: a?.template_id ?? null }, { db })));
    refresh(a?.template_id as string | undefined);
    return { ok: true, removed: r.removed, kept: r.kept ?? [] };
  });
}

export type { TemplateContent };
