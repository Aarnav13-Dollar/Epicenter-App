import type { SupabaseClient } from "@supabase/supabase-js";

export interface AlumniProfile {
  id: string; full_name: string; indus_graduation_year: number; university_name: string; course: string;
  class_year: number; country: string; current_position: string | null; linkedin_url: string | null;
  bio: string | null; open_to_mentoring: boolean; help_topics: string[]; is_demo: boolean; is_published: boolean;
}
export type BuddyStatus = "pending" | "approved" | "declined";

export async function loadAlumni(supabase: SupabaseClient): Promise<AlumniProfile[]> {
  const { data, error } = await supabase.from("alumni_profiles")
    .select("id, full_name, indus_graduation_year, university_name, course, class_year, country, current_position, linkedin_url, bio, open_to_mentoring, help_topics, is_demo, is_published")
    .order("is_demo").order("full_name");
  if (error) throw new Error(error.message);
  return (data ?? []) as AlumniProfile[];
}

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
