// Stage 16 Agent C (item 6): roadmap templates. Pure helpers only (no server
// imports), so the shape, overlap rule, class derivation and student filter are
// unit-tested directly. Writes go through lib/actions/roadmap-templates.ts and the
// SECURITY INVOKER functions in migration 0066.
export const TEMPLATE_CATEGORIES = ["academic", "ec", "essay", "testing", "documents_admin", "other"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];
export const CATEGORY_LABEL: Record<TemplateCategory, string> = {
  academic: "Academic", ec: "Extracurricular", essay: "Essay", testing: "Testing", documents_admin: "Documents and admin", other: "Other",
};

export interface TemplateTask { title: string; category: TemplateCategory; offset_days: number | null; description: string | null }
export interface TemplateMilestone { title: string; tasks: TemplateTask[] }
export interface TemplateContent { milestones: TemplateMilestone[] }

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Validates and cleans template content from a form or the database. Days count from the assignment date; null = no due date. */
export function parseContent(raw: unknown): { ok: true; content: TemplateContent } | { ok: false; error: string } {
  const ms = (raw as { milestones?: unknown } | null)?.milestones;
  if (!Array.isArray(ms) || ms.length === 0) return { ok: false, error: "Add at least one milestone." };
  if (ms.length > 20) return { ok: false, error: "A template can have up to 20 milestones." };
  const out: TemplateMilestone[] = [];
  for (const m of ms) {
    const title = str((m as { title?: unknown }).title).slice(0, 120);
    if (title.length < 2) return { ok: false, error: "Every milestone needs a name." };
    const ts = (m as { tasks?: unknown }).tasks;
    if (!Array.isArray(ts)) return { ok: false, error: "Every milestone needs a task list." };
    if (ts.length > 40) return { ok: false, error: "A milestone can have up to 40 tasks." };
    const tasks: TemplateTask[] = [];
    for (const t of ts) {
      const o = t as Record<string, unknown>; const tt = str(o.title).slice(0, 200);
      if (tt.length < 2) return { ok: false, error: "Every task needs a name." };
      const d = o.offset_days; let offset: number | null = null;
      if (d !== null && d !== undefined && d !== "") {
        const n = Number(d);
        if (!Number.isInteger(n) || n < 0 || n > 1000) return { ok: false, error: "Due days must be a whole number from 0 to 1000." };
        offset = n;
      }
      const category = (TEMPLATE_CATEGORIES as readonly string[]).includes(String(o.category)) ? (o.category as TemplateCategory) : "other";
      tasks.push({ title: tt, category, offset_days: offset, description: str(o.description).slice(0, 600) || null });
    }
    out.push({ title, tasks });
  }
  if (!out.some((m) => m.tasks.length)) return { ok: false, error: "Add at least one task." };
  return { ok: true, content: { milestones: out } };
}

/** Same normalisation the SQL function uses for milestone reuse, plus punctuation. */
export const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const itemKey = (milestoneIndex: number, taskIndex: number) => `${milestoneIndex + 1}:${taskIndex + 1}`;

const DAY = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
export function addDaysIso(iso: string, n: number): string { return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10); }

/**
 * A student's roadmap as a template. Due dates become days from `today`
 * (a date already past becomes 0); tasks with no date keep no date.
 * Evidence, status and comments are never copied: only the plan.
 */
export function roadmapToTemplate(
  milestones: { id: string; title: string }[],
  tasks: { title: string; category: string | null; due_date: string | null; milestone_id: string | null; description?: string | null }[],
  today: string,
): TemplateContent {
  const cat = (c: string | null): TemplateCategory => ((TEMPLATE_CATEGORIES as readonly string[]).includes(c ?? "") ? (c as TemplateCategory) : "other");
  const toTask = (t: (typeof tasks)[number]): TemplateTask => ({
    title: t.title.slice(0, 200), category: cat(t.category), offset_days: t.due_date ? Math.min(1000, Math.max(0, daysBetween(today, t.due_date))) : null, description: t.description?.slice(0, 600) || null,
  });
  const out: TemplateMilestone[] = milestones.map((m) => ({ title: m.title.slice(0, 120), tasks: tasks.filter((t) => t.milestone_id === m.id).map(toTask).slice(0, 40) }));
  const loose = tasks.filter((t) => !t.milestone_id || !milestones.some((m) => m.id === t.milestone_id));
  if (loose.length) out.push({ title: "Other tasks", tasks: loose.map(toTask).slice(0, 40) });
  return { milestones: out.filter((m) => m.tasks.length).slice(0, 20) };
}

/**
 * Overlap rule (recorded in docs/stage16/AGENT_C.md): a template task overlaps a
 * task the student already has when their normalised titles are equal AND they sit
 * in the same milestone (normalised title) OR share the same category.
 */
export interface ExistingTask { title: string; category: string | null; milestone: string | null }
export interface Overlap { key: string; title: string }
export function findOverlaps(content: TemplateContent, existing: ExistingTask[]): Overlap[] {
  const have = existing.map((t) => ({ title: normTitle(t.title), category: t.category ?? "other", milestone: t.milestone ? normTitle(t.milestone) : null }));
  const out: Overlap[] = [];
  content.milestones.forEach((m, mi) => {
    const mt = normTitle(m.title);
    m.tasks.forEach((t, ti) => {
      const tt = normTitle(t.title);
      if (have.some((h) => h.title === tt && (h.milestone === mt || h.category === t.category))) out.push({ key: itemKey(mi, ti), title: t.title });
    });
  });
  return out;
}

/** "Class of 2027": the year a student in `grade` finishes Grade 12, from the current school year's end date. */
export function classOf(grade: number | null, yearEnd: string | null): number | null {
  if (grade == null || !yearEnd) return null;
  return Number(yearEnd.slice(0, 4)) + (12 - grade);
}

export interface PoolStudent { id: string; name: string; grade: number | null; section: string | null; classYear: number | null }
export interface PoolFilter { grade?: number | null; section?: string | null; classYear?: number | null; q?: string }
export function filterPool(pool: PoolStudent[], f: PoolFilter): PoolStudent[] {
  const q = f.q?.trim().toLowerCase();
  return pool.filter((s) =>
    (f.grade == null || s.grade === f.grade) &&
    (!f.section || (s.section ?? "").toLowerCase() === f.section.toLowerCase()) &&
    (f.classYear == null || s.classYear === f.classYear) &&
    (!q || s.name.toLowerCase().includes(q)));
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const taskCount = (c: TemplateContent) => c.milestones.reduce((n, m) => n + m.tasks.length, 0);
export const UNDO_WINDOW_MS = 24 * 3_600_000;
export const canUndo = (assignedAt: string, undoneAt: string | null, now = Date.now()) => !undoneAt && now - Date.parse(assignedAt) < UNDO_WINDOW_MS;

/** Turns the database's raised messages into the words a counsellor reads. */
export function assignError(message: string | undefined): string {
  if (!message) return "We couldn't assign that roadmap. Nothing was changed.";
  if (/caseload|row-level security|42501/i.test(message)) return "Some of these students aren't on your caseload. Nothing was assigned.";
  if (/not available/i.test(message)) return "That template isn't available any more.";
  if (/at least one student/i.test(message)) return "Choose at least one student.";
  if (/24 hours/i.test(message)) return "It's more than 24 hours since this was assigned, so it can't be undone. Edit each roadmap instead.";
  if (/already undone/i.test(message)) return "That assignment was already undone.";
  return "We couldn't do that just now. Nothing was changed.";
}
