import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityKind } from "@/lib/task-profile-map";

// Stage 16 B (item 4): student_activities is the one record of what a student
// does outside class. student_profiles.extracurriculars (JSON) is frozen: 0051
// copied it here and nothing writes it any more.

export const KINDS: Record<ActivityKind, string> = {
  activity: "Activity", research: "Research", service: "Service", work: "Work experience", leadership: "Leadership",
  competition: "Competition", course: "Course", creative: "Creative", sport: "Sport", other: "Other",
};
export const isKind = (k: string): k is ActivityKind => k in KINDS;

export type ActivitySource = "student" | "counsellor" | "task" | "import" | "onboarding";
export interface Activity {
  id: string; kind: ActivityKind; title: string; role: string | null; organisation: string | null;
  start_date: string | null; end_date: string | null; hours_per_week: number | null; description: string | null;
  duration_text: string | null; evidence_document_id: string | null; source: ActivitySource; source_task_id: string | null;
  hidden_by_student: boolean; academic_year_id: string | null;
}
/** What every reader outside My Profile needs: visible entries only. */
export type ActivityLite = Pick<Activity, "kind" | "title" | "role" | "organisation" | "description" | "hours_per_week" | "duration_text">;

const COLS = "id, kind, title, role, organisation, start_date, end_date, hours_per_week, description, duration_text, evidence_document_id, source, source_task_id, hidden_by_student, academic_year_id";

/** Through the caller's RLS client. Hidden entries only when asked (My Profile, the counsellor's Overview). */
export async function loadActivities(db: SupabaseClient, studentId: string, opts: { includeHidden?: boolean } = {}): Promise<Activity[]> {
  let q = db.from("student_activities").select(COLS).eq("student_id", studentId);
  if (!opts.includeHidden) q = q.eq("hidden_by_student", false);
  const { data, error } = await q.order("start_date", { ascending: false, nullsFirst: false }).order("created_at").order("id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Activity[]).map((a) => ({ ...a, hours_per_week: a.hours_per_week === null ? null : Number(a.hours_per_week) }));
}

/** The text the rules read for fields of interest. Kind label included, so "Research" counts as research. */
export const activityText = (a: ActivityLite): string => [a.title, a.role, a.organisation, a.description].filter(Boolean).join(" ");

/** "Mar 2025 – now", "3 hrs/week", or the old free-text duration. */
export function activityWhen(a: Pick<Activity, "start_date" | "end_date" | "hours_per_week" | "duration_text">): string {
  const m = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  const span = a.start_date ? `${m(a.start_date)} – ${a.end_date ? m(a.end_date) : "now"}` : a.end_date ? m(a.end_date) : a.duration_text;
  const hrs = a.hours_per_week ? `${a.hours_per_week} hrs/week` : null;
  return [span, hrs].filter(Boolean).join(" · ");
}

/** The old {activity, role, duration} shape some readers (plan, PDF, family) still take. */
export const legacyShape = (a: ActivityLite & Partial<Pick<Activity, "start_date" | "end_date">>) => ({
  activity: a.title, role: a.role ?? "", duration: activityWhen({ start_date: a.start_date ?? null, end_date: a.end_date ?? null, hours_per_week: a.hours_per_week, duration_text: a.duration_text }),
});

/** Agent A's documents table, read through RLS. Missing table (not merged yet) means no picker, never an error. */
export async function loadEvidenceOptions(db: SupabaseClient, studentId: string): Promise<{ id: string; title: string; category: string | null }[] | null> {
  const { data, error } = await db.from("student_documents").select("id, title, category").eq("student_id", studentId).gt("current_version", 0).order("created_at", { ascending: false }).limit(100);
  if (error) return null;
  return (data ?? []) as { id: string; title: string; category: string | null }[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Pure: form fields to a row, or a message. */
export function parseActivityForm(fd: FormData): { row: Record<string, unknown> } | { error: string } {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const title = s("title").slice(0, 160); const kind = s("kind") || "activity";
  if (title.length < 2) return { error: "Give it a name." };
  if (!isKind(kind)) return { error: "Choose a type." };
  const start = s("start_date"); const end = s("end_date");
  if ((start && !isDate(start)) || (end && !isDate(end))) return { error: "Enter the dates in full." };
  if (start && end && end < start) return { error: "The end date is before the start date." };
  const hrsRaw = s("hours_per_week"); const hrs = hrsRaw ? Number(hrsRaw) : null;
  if (hrs !== null && (!Number.isFinite(hrs) || hrs < 0 || hrs > 80)) return { error: "Hours per week must be between 0 and 80." };
  const year = s("academic_year_id"); const evidence = s("evidence_document_id");
  return { row: {
    kind, title, role: s("role").slice(0, 120) || null, organisation: s("organisation").slice(0, 160) || null,
    start_date: start || null, end_date: end || null, hours_per_week: hrs === null ? null : Math.round(hrs * 10) / 10,
    description: s("description").slice(0, 1500) || null,
    ...(year && UUID.test(year) ? { academic_year_id: year } : {}),
    evidence_document_id: evidence && UUID.test(evidence) ? evidence : null,
  } };
}

