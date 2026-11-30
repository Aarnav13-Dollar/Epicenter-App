import type { SupabaseClient } from "@supabase/supabase-js";

export interface AlumniProfile {
  id: string; full_name: string; indus_graduation_year: number; university_name: string; course: string;
  class_year: number; country: string; current_position: string | null; linkedin_url: string | null;
  bio: string | null; open_to_mentoring: boolean; help_topics: string[]; is_demo: boolean; is_published: boolean; university_id: string | null; avatar_url: string | null;
}
export type BuddyStatus = "pending" | "approved" | "declined";

export async function loadAlumni(supabase: SupabaseClient): Promise<AlumniProfile[]> {
  const { data, error } = await supabase.from("alumni_profiles")
    .select("id, full_name, indus_graduation_year, university_name, course, class_year, country, current_position, linkedin_url, bio, open_to_mentoring, help_topics, is_demo, is_published, university_id, avatar_url")
    .order("is_demo").order("full_name");
  if (error) throw new Error(error.message);
  return (data ?? []) as AlumniProfile[];
}

export const shortYear = (y: number) => `'${String(y % 100).padStart(2, "0")}`;
export const REASON_MAX = 500;
/** One text for the counsellor, inside the column's 500 character limit. */
export const composeReason = (reason: string, help: string) => [help.trim() ? `Help with: ${help.trim()}.` : "", reason.trim()].filter(Boolean).join(" ").slice(0, REASON_MAX);
export const classLabel = (y: number) => `Class of '${String(y % 100).padStart(2, "0")}`;
export const isLinkedInUrl = (s: string) => /^https:\/\/(www\.)?linkedin\.com\/in\/[^\s]+$/.test(s);

export interface AlumniFilters { query: string; university: string; country: string; course: string; year: string; mentoring: boolean }
export const NO_FILTERS: AlumniFilters = { query: "", university: "", country: "", course: "", year: "", mentoring: false };

export function filterAlumni(all: AlumniProfile[], f: AlumniFilters): AlumniProfile[] {
  const q = f.query.trim().toLowerCase();
  return all.filter((a) =>
    (!q || `${a.full_name} ${a.university_name} ${a.country} ${a.course}`.toLowerCase().includes(q)) &&
    (!f.university || a.university_name === f.university) && (!f.country || a.country === f.country) &&
    (!f.course || a.course === f.course) && (!f.year || String(a.indus_graduation_year) === f.year) &&
    (!f.mentoring || a.open_to_mentoring));
}
