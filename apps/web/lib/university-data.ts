import type { SupabaseClient } from "@supabase/supabase-js";

export interface FactSource { url: string; year?: number; note?: string }
export interface UniversityView {
  id: string; name: string; country: string; city: string | null;
  setting: "urban" | "suburban" | "rural" | null; schoolType: "public" | "private" | null;
  enrolment: number | null; acceptanceRate: number | null; tuition: number | null; currency: string | null;
  qsRank: number | null; qsTied: boolean; studentFacultyRatio: string | null; classSizeNote: string | null;
  applicationSystem: string | null; deadlines: string | null; courses: string[]; flagship: string[];
  scholarships: { name: string; url: string }[]; ibText: string | null; typicalIbPoints: number | null;
  internships: string | null; nearestCity: string | null; nearestCityDistance: string | null;
  tourUrl: string | null; website: string | null; sources: Record<string, FactSource>;
}

type Row = Record<string, unknown> & { universities: { name: string; country: string } };

export async function loadUniversities(supabase: SupabaseClient, id?: string): Promise<UniversityView[]> {
  let q = supabase.from("university_profiles").select("*, universities!inner(name, country)");
  if (id) q = q.eq("university_id", id);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.university_id as string, name: r.universities.name, country: r.universities.country,
    city: r.city as string | null, setting: r.setting as UniversityView["setting"], schoolType: r.school_type as UniversityView["schoolType"],
    enrolment: num(r.enrolment), acceptanceRate: num(r.acceptance_rate), tuition: num(r.tuition_international),
    currency: r.tuition_currency as string | null, qsRank: num(r.qs_rank), qsTied: Boolean(r.qs_rank_tied),
    studentFacultyRatio: r.student_faculty_ratio as string | null, classSizeNote: r.class_size_note as string | null,
    applicationSystem: r.application_system as string | null, deadlines: r.deadlines as string | null,
    courses: (r.courses as string[]) ?? [], flagship: (r.flagship_courses as string[]) ?? [],
    scholarships: (r.scholarships as UniversityView["scholarships"]) ?? [], ibText: r.typical_ib_requirement as string | null,
    typicalIbPoints: num(r.typical_ib_points), internships: r.internships_industry as string | null,
    nearestCity: r.nearest_major_city as string | null, nearestCityDistance: r.nearest_major_city_distance as string | null,
    tourUrl: r.campus_tour_url as string | null, website: r.website as string | null,
    sources: (r.sources as Record<string, FactSource>) ?? {},
  })).sort((a, b) => (a.qsRank ?? 9999) - (b.qsRank ?? 9999) || a.name.localeCompare(b.name));
}
