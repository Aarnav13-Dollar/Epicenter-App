import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortraitPart } from "../../../packages/ai/src/portrait";
import type { Level } from "./achievements";
import type { ReportKind } from "./student-reports";

type Score = { raw: number; max: number; items: number };
export interface FamilyView {
  student: { name: string | null; grade: number | null; major: string | null };
  profile: { subjects: string[]; predicted: Record<string, number>; scores: Record<string, string | number>; activities: { activity: string | null; role: string | null; duration: string | null }[] };
  achievements: { title: string; level: Level; date: string | null; description: string | null }[];
  /** Null until the counsellor releases the Compass to the family. */
  assessments: Record<string, Record<string, Score>> | null;
  portrait: { id: string; part: PortraitPart; kind: "told" | "suggests"; text: string }[] | null;
  notes: { id: string; text: string; ai_cleaned: boolean; created_at: string }[];
  meetings: { starts_at: string }[];
  documents: { id: string; path: string; uploaded_at: string; url?: string | null }[];
  school_reports: { id: string; title: string; kind: ReportKind; year: string; version: number; path: string; url?: string | null }[];
}
/** One function for both the parent pages and the student's preview, so they cannot differ. */
export async function loadFamilyView(db: SupabaseClient, studentId: string): Promise<FamilyView | null> {
  const { data, error } = await db.rpc("family_view", { target: studentId });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const view = data as FamilyView;
  // Stage 16 B: activities come from student_activities (hidden ones never), not the frozen JSON.
  const { data: acts, error: actsError } = await db.rpc("family_activities", { target: studentId });
  if (!actsError && Array.isArray(acts) && view.profile) view.profile.activities = acts as FamilyView["profile"]["activities"];
  const sign = async <T extends { path: string }>(bucket: string, xs: T[]) => {
    if (!xs.length) return xs;
    const { data: s } = await db.storage.from(bucket).createSignedUrls(xs.map((x) => x.path), 3600);
    return xs.map((x) => ({ ...x, url: s?.find((y) => y.path === x.path)?.signedUrl ?? null }));
  };
  [view.documents, view.school_reports] = await Promise.all([sign("documents", view.documents), sign("student-reports", view.school_reports)]);
  return view;
}
export interface Child { student_id: string; first_name: string; consented: boolean }
/** The four pages a parent has. Nothing else is linked or routed. */
export const PARENT_NAV = [["Dashboard", "/parent"], ["Profile", "/parent/profile"], ["Compass", "/parent/compass"], ["Counsellor notes", "/parent/notes"]] as const;
