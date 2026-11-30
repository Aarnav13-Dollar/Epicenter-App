import type { SupabaseClient } from "@supabase/supabase-js";
import { reference } from "@/lib/reference-cache";

export interface FactSource { url: string; year?: number; note?: string }
export interface Ranking { publisher: string; rank: string; year: number; url: string }
export interface ScoreRange { label: string; min: number; max: number; scaleMin: number; scaleMax: number; url: string; year: number }
export interface CostYear { year: string; currency: string; lines: { label: string; amount: number }[]; application_fee?: number; note?: string; url: string; partial?: boolean }
export interface UniversityView {
  id: string; name: string; country: string; city: string | null;
  setting: "urban" | "suburban" | "rural" | null; schoolType: "public" | "private" | null;
  enrolment: number | null; acceptanceRate: number | null; tuition: number | null; currency: string | null;
  qsRank: number | null; qsTied: boolean; studentFacultyRatio: string | null; classSizeNote: string | null;
  applicationSystem: string | null; deadlines: string | null; courses: string[]; flagship: string[];
  scholarships: { name: string; url: string; amount?: string | null; eligibility?: string | null }[]; ibText: string | null; typicalIbPoints: number | null;
  internships: string | null; nearestCity: string | null; nearestCityDistance: string | null;
  tourUrl: string | null; website: string | null; institutionType: string | null; founded: number | null; graduationRate: number | null;
  medianSalary: number | null; internationalPct: number | null; rankings: Ranking[]; rankingHistory: { publisher: string; points: { year: number; rank: number }[] }[];
  acceptanceHistory: { year: number; rate: number; applications: number; offers: number; url: string }[];
  satRange: ScoreRange[]; actRange: ScoreRange[]; costs: CostYear[]; netPrice: { amount: number; currency: string; year: string; label: string; url: string } | null;
  popularMajors: { major: string; gradPct: number; salary: string }[]; ibByCourse: { course: string; points: number; text: string; url: string; year: number }[];
  requiredDocuments: string[]; social: Record<string, string>; aiSummary: string | null; sources: Record<string, FactSource>;
}

type Row = Record<string, unknown> & { universities: { name: string; country: string } };

/** The same for everyone (RLS on these tables is `using (true)`), so cached. */
export async function loadUniversities(supabase: SupabaseClient, id?: string): Promise<UniversityView[]> {
  const all = await reference("universities", () => queryUniversities(supabase));
  return id ? all.filter((u) => u.id === id) : all;
}
async function queryUniversities(supabase: SupabaseClient): Promise<UniversityView[]> {
  const { data, error } = await supabase.from("university_profiles").select("*, universities!inner(name, country)");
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
    institutionType: r.institution_type as string | null, founded: num(r.founded_year), graduationRate: num(r.graduation_rate), medianSalary: num(r.median_salary),
    internationalPct: num(r.international_pct), rankings: (r.rankings as Ranking[]) ?? [], rankingHistory: (r.ranking_history as UniversityView["rankingHistory"]) ?? [],
    acceptanceHistory: (r.acceptance_history as UniversityView["acceptanceHistory"]) ?? [], satRange: (r.sat_range as ScoreRange[]) ?? [], actRange: (r.act_range as ScoreRange[]) ?? [],
    costs: (r.cost_breakdown as CostYear[]) ?? [], netPrice: r.net_price as UniversityView["netPrice"], popularMajors: (r.popular_majors as UniversityView["popularMajors"]) ?? [],
    ibByCourse: (r.ib_by_course as UniversityView["ibByCourse"]) ?? [], requiredDocuments: (r.required_documents as string[]) ?? [],
    social: (r.social_links as Record<string, string>) ?? {}, aiSummary: r.ai_summary as string | null,
    sources: (r.sources as Record<string, FactSource>) ?? {},
  })).sort((a, b) => (a.qsRank ?? 9999) - (b.qsRank ?? 9999) || a.name.localeCompare(b.name));
}
