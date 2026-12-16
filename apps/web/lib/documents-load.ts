import type { SupabaseClient } from "@supabase/supabase-js";
import { isNew, type DocVersion, type DocumentCategory, type StudentDocument } from "@/lib/documents";

// Server-side loading for the Documents tab. Every read goes through the
// caller's RLS-scoped client, so a student never receives a confidential
// letter and a parent only receives released categories.

export const BUCKET = "student-documents";
/** Signed links are short-lived: a withdrawn family release stops working within this time. */
const LINK_SECONDS = 900;
export type SignedVersion = DocVersion & { viewUrl: string | null; downloadUrl: string | null };
export type LoadedDocument = Omit<StudentDocument, "versions"> & { versions: SignedVersion[]; isNew: boolean; gradesSaved: number };
export interface GradeRow { id: string; subject: string; level: string | null; term: string; grade: string; source: "manual" | "transcript" | "lms"; source_document_id: string | null; ai_used: boolean; academic_year_id: string | null }
export interface YearOption { id: string; label: string; is_current: boolean }

type Raw = Omit<StudentDocument, "versions"> & { student_document_versions: (Omit<DocVersion, "uploader"> & { users: { full_name: string | null } | null })[] };

export async function loadStudentDocuments(db: SupabaseClient, studentId: string, opts: { viewerId?: string; trackSeen?: boolean } = {}): Promise<LoadedDocument[]> {
  const { data, error } = await db
    .from("student_documents")
    .select("id, student_id, category, title, current_version, confidential, created_at, updated_at, student_document_versions(id, version, storage_path, mime_type, size_bytes, original_name, uploaded_at, users:uploaded_by(full_name))")
    .eq("student_id", studentId)
    .gt("current_version", 0)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Raw[];
  const paths = rows.flatMap((r) => r.student_document_versions.map((v) => v.storage_path));
  const [view, download, seen, grades] = await Promise.all([
    paths.length ? db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS) : Promise.resolve({ data: [] }),
    paths.length ? db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS, { download: true }) : Promise.resolve({ data: [] }),
    opts.trackSeen && opts.viewerId && rows.length ? db.from("student_document_views").select("document_id, seen_version").eq("user_id", opts.viewerId).in("document_id", rows.map((r) => r.id)) : Promise.resolve({ data: [] }),
    rows.some((r) => r.category === "transcripts") ? db.from("student_grades").select("source_document_id").eq("student_id", studentId).not("source_document_id", "is", null) : Promise.resolve({ data: [] }),
  ]);
  const url = (list: { path: string | null; signedUrl: string | null }[] | null | undefined, p: string) => list?.find((s) => s.path === p)?.signedUrl ?? null;
  const seenBy = new Map(((seen.data ?? []) as { document_id: string; seen_version: number }[]).map((s) => [s.document_id, s.seen_version]));
  const gradeCount = new Map<string, number>();
  for (const g of (grades.data ?? []) as { source_document_id: string }[]) gradeCount.set(g.source_document_id, (gradeCount.get(g.source_document_id) ?? 0) + 1);
  return rows.map(({ student_document_versions: vs, ...d }) => ({
    ...d,
    category: d.category as DocumentCategory,
    isNew: !!opts.trackSeen && isNew(d, seenBy.get(d.id)),
    gradesSaved: gradeCount.get(d.id) ?? 0,
    versions: vs
      .map(({ users, ...v }) => ({ ...v, uploader: users?.full_name ?? null, viewUrl: url(view.data as never, v.storage_path), downloadUrl: url(download.data as never, v.storage_path) }))
      .sort((a, b) => b.version - a.version),
  }));
}

export async function loadReleases(db: SupabaseClient, studentId: string): Promise<DocumentCategory[]> {
  const { data } = await db.from("student_document_releases").select("category").eq("student_id", studentId);
  return ((data ?? []) as { category: DocumentCategory }[]).map((r) => r.category);
}

export async function loadYears(db: SupabaseClient): Promise<YearOption[]> {
  const { data } = await db.from("academic_years").select("id, label, is_current").order("start_date", { ascending: false });
  return (data ?? []) as YearOption[];
}

export async function loadGrades(db: SupabaseClient, studentId: string): Promise<GradeRow[]> {
  const { data } = await db.from("student_grades").select("id, subject, level, term, grade, source, source_document_id, ai_used, academic_year_id").eq("student_id", studentId).order("subject");
  return (data ?? []) as GradeRow[];
}
