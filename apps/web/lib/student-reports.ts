import type { SupabaseClient } from "@supabase/supabase-js";

export const REPORT_KINDS = { recommendation: "Letters of recommendation", predicted_grades: "IB predicted grades", final_transcript: "Final transcripts", grade10_transcript: "Grade 10 transcripts", other: "Other reports" } as const;
export type ReportKind = keyof typeof REPORT_KINDS;
export interface StudentReport { id: string; student_id: string; academic_year: string; kind: ReportKind; title: string; version: number; storage_path: string; shared_with_student: boolean; shared_with_family: boolean; uploaded_at: string; uploader: string | null }
/** August starts the school year: 1 December 2026 is 2026-27. */
export const academicYear = (iso: string) => { const y = Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) >= 8 ? 0 : 1); return `${y}-${String((y + 1) % 100).padStart(2, "0")}`; };
export const recentYears = (iso: string, n = 4) => { const y = Number(academicYear(iso).slice(0, 4)); return Array.from({ length: n }, (_, i) => `${y - i}-${String((y - i + 1) % 100).padStart(2, "0")}`); };
export interface ReportGroup { kind: ReportKind; title: string; versions: StudentReport[] }
/** Newest year first, then kind in a fixed order, newest version on top. */
export function byYear(rows: StudentReport[]): { year: string; groups: ReportGroup[] }[] {
  const order = Object.keys(REPORT_KINDS);
  return [...new Set(rows.map((r) => r.academic_year))].sort().reverse().map((year) => {
    const m = new Map<string, ReportGroup>();
    for (const r of rows.filter((x) => x.academic_year === year)) { const k = `${r.kind}|${r.title.toLowerCase()}`; const g = m.get(k) ?? { kind: r.kind, title: r.title, versions: [] }; g.versions.push(r); m.set(k, g); }
    return { year, groups: [...m.values()].map((g) => ({ ...g, versions: g.versions.sort((a, b) => b.version - a.version) })).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.title.localeCompare(b.title)) };
  });
}
export async function loadReportsFor(db: SupabaseClient, studentId: string): Promise<(StudentReport & { url: string | null })[]> {
  const { data, error } = await db.from("student_reports").select("id, student_id, academic_year, kind, title, version, storage_path, shared_with_student, shared_with_family, uploaded_at, users:uploaded_by(full_name)").eq("student_id", studentId).order("uploaded_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = (data as unknown as (Omit<StudentReport, "uploader"> & { users: { full_name: string | null } | null })[]).map(({ users, ...r }) => ({ ...r, uploader: users?.full_name ?? null }));
  const signed = rows.length ? ((await db.storage.from("student-reports").createSignedUrls(rows.map((r) => r.storage_path), 3600)).data ?? []) : [];
  return rows.map((r) => ({ ...r, url: signed.find((s) => s.path === r.storage_path)?.signedUrl ?? null }));
}
