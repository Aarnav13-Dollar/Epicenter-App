import type { SupabaseClient } from "@supabase/supabase-js";
import { classOf, findOverlaps, parseContent, type ExistingTask, type Overlap, type PoolStudent, type TemplateContent } from "@/lib/roadmap-templates";

// Server-side reads for roadmap templates. Every query runs on the caller's
// RLS-scoped client: a counsellor's pool is their caseload, the head's is everyone.

export interface TemplateRow { id: string; title: string; description: string | null; content: TemplateContent; created_by: string | null; source_student_id: string | null; updated_at: string; archived_at: string | null; author: string | null }

export async function loadTemplates(db: SupabaseClient, opts: { archived?: boolean } = {}): Promise<TemplateRow[]> {
  let q = db.from("roadmap_templates").select("id, title, description, content, created_by, source_student_id, updated_at, archived_at, author:created_by(full_name)").order("updated_at", { ascending: false });
  q = opts.archived ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  const { data } = await q;
  return ((data ?? []) as unknown as (Omit<TemplateRow, "author" | "content"> & { content: unknown; author: { full_name: string | null } | null })[]).map((r) => {
    const p = parseContent(r.content);
    return { ...r, content: p.ok ? p.content : { milestones: [] }, author: r.author?.full_name ?? null };
  });
}

export async function loadTemplate(db: SupabaseClient, id: string): Promise<TemplateRow | null> {
  const { data } = await db.from("roadmap_templates").select("id, title, description, content, created_by, source_student_id, updated_at, archived_at, author:created_by(full_name)").eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as unknown as Omit<TemplateRow, "author" | "content"> & { content: unknown; author: { full_name: string | null } | null };
  const p = parseContent(r.content);
  return { ...r, content: p.ok ? p.content : { milestones: [] }, author: r.author?.full_name ?? null };
}

/** Students this person may assign to, with grade and section from the current year's enrolment. */
export async function loadPool(db: SupabaseClient): Promise<{ pool: PoolStudent[]; yearLabel: string | null }> {
  const { data: year } = await db.from("academic_years").select("id, label, end_date").eq("is_current", true).maybeSingle();
  if (!year) return { pool: [], yearLabel: null };
  const { data } = await db.from("student_enrolments").select("student_id, grade, section, student:student_id(full_name)").eq("academic_year_id", year.id).eq("status", "active");
  const pool = ((data ?? []) as unknown as { student_id: string; grade: number | null; section: string | null; student: { full_name: string | null } | null }[])
    .map((r) => ({ id: r.student_id, name: r.student?.full_name ?? "Unnamed student", grade: r.grade, section: r.section?.trim() || null, classYear: classOf(r.grade, year.end_date as string) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { pool, yearLabel: year.label as string };
}

/** Each chosen student's existing tasks, read under RLS, checked against the template. */
export async function overlapsFor(db: SupabaseClient, content: TemplateContent, studentIds: string[]): Promise<Map<string, Overlap[]>> {
  const out = new Map<string, Overlap[]>(studentIds.map((id) => [id, []]));
  if (!studentIds.length) return out;
  const { data } = await db.from("tasks").select("student_id, title, category, milestone:milestone_id(title)").in("student_id", studentIds);
  const by = new Map<string, ExistingTask[]>();
  for (const t of (data ?? []) as unknown as { student_id: string; title: string; category: string | null; milestone: { title: string } | null }[]) {
    (by.get(t.student_id) ?? by.set(t.student_id, []).get(t.student_id)!).push({ title: t.title, category: t.category, milestone: t.milestone?.title ?? null });
  }
  for (const id of studentIds) out.set(id, findOverlaps(content, by.get(id) ?? []));
  return out;
}
