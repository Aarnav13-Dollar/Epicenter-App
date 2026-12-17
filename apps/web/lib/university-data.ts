import type { SupabaseClient } from "@supabase/supabase-js";
import type { AidPolicy, EntranceExam, FitUniversity, Scholarship } from "@epicenter/ai";
import { schemesFor } from "@epicenter/ai";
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
  /** Stage 17. Verified entrance exams (university_profiles.entrance_exams). */
  entranceExams?: EntranceExam[];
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
    entranceExams: ((r.entrance_exams as { exam: string; required_for: string; source_url: string; evidence?: string; checked_on?: string; applies_if?: { curriculum?: string[]; ib_below?: number; citizenships?: string[]; citizenships_not?: string[] } | null }[]) ?? [])
      .filter((e) => e?.exam && e.source_url)
      .map((e) => ({ exam: e.exam, requiredFor: e.required_for ?? "", sourceUrl: e.source_url, evidence: e.evidence, checkedOn: e.checked_on,
        appliesIf: e.applies_if ? { curriculum: e.applies_if.curriculum, ibBelow: e.applies_if.ib_below, citizenships: e.applies_if.citizenships, citizenshipsNot: e.applies_if.citizenships_not } : null })),
  })).sort((a, b) => (a.qsRank ?? 9999) - (b.qsRank ?? 9999) || a.name.localeCompare(b.name));
}

// ---- Stage 17: funding reference data -----------------------------------------
// Same for everyone (RLS `using (true)`, writes service-only), so cached like universities.

type ScholarshipRow = {
  id: string; university_id: string | null; provider: string; name: string; kind: Scholarship["kind"];
  amount_text: string | null; deadline_text: string | null; deadline: string | null; min_ib: number | null; min_sat: number | null;
  citizenships_allowed: string[] | null; citizenships_excluded: string[] | null; residency_required: string[] | null;
  income_cap: number | string | null; income_cap_currency: string | null; subjects: string[] | null; gender: string | null; regions: string[] | null;
  destination_countries?: string[] | null; eligibility_notes: string | null; source_url: string; checked_on: string;
};
export const toScholarship = (r: ScholarshipRow): Scholarship => ({
  id: r.id, universityId: r.university_id, provider: r.provider, name: r.name, kind: r.kind,
  amountText: r.amount_text, deadlineText: r.deadline_text, deadline: r.deadline,
  minIb: r.min_ib, minSat: r.min_sat, citizenshipsAllowed: r.citizenships_allowed, citizenshipsExcluded: r.citizenships_excluded ?? [],
  residencyRequired: r.residency_required, incomeCap: r.income_cap === null ? null : Number(r.income_cap), incomeCapCurrency: r.income_cap_currency,
  subjects: r.subjects, gender: r.gender, regions: r.regions, destinationCountries: r.destination_countries ?? null,
  eligibilityNotes: r.eligibility_notes, sourceUrl: r.source_url, checkedOn: r.checked_on,
});

export async function loadScholarships(supabase: SupabaseClient): Promise<Scholarship[]> {
  return reference("scholarships", async () => {
    const { data, error } = await supabase.from("scholarships").select("*").order("name");
    if (error) throw new Error(error.message);
    return ((data ?? []) as ScholarshipRow[]).map(toScholarship);
  });
}

type AidRow = {
  university_id: string; need_blind_international: boolean | null; need_blind_international_source_url: string | null;
  meets_full_need_international: boolean | null; meets_full_need_international_source_url: string | null;
  meets_full_need_domestic: boolean | null; meets_full_need_domestic_source_url: string | null; checked_on: string;
};
export async function loadAidPolicies(supabase: SupabaseClient): Promise<Map<string, AidPolicy>> {
  const rows = await reference("university_aid_policy", async () => {
    const { data, error } = await supabase.from("university_aid_policy").select("*");
    if (error) throw new Error(error.message);
    return (data ?? []) as AidRow[];
  });
  return new Map(rows.map((r) => [r.university_id, {
    needBlindInternational: r.need_blind_international, meetsFullNeedInternational: r.meets_full_need_international, meetsFullNeedDomestic: r.meets_full_need_domestic,
    sourceUrl: r.meets_full_need_international_source_url ?? r.need_blind_international_source_url ?? r.meets_full_need_domestic_source_url, checkedOn: r.checked_on,
  }]));
}

/** Total SAT (400–1600) from a composite range, or the two sections added together. */
export function satTotal(ranges: ScoreRange[]): { min: number; max: number } | null {
  const composite = ranges.find((r) => r.scaleMax === 1600 || /composite|total/i.test(r.label));
  if (composite) return { min: composite.min, max: composite.max };
  const math = ranges.find((r) => /math/i.test(r.label)); const rw = ranges.find((r) => /read|writ|ebrw|verbal/i.test(r.label));
  return math && rw ? { min: math.min + rw.min, max: math.max + rw.max } : null;
}
export function actComposite(ranges: ScoreRange[]): { min: number; max: number } | null {
  const c = ranges.find((r) => /composite/i.test(r.label) || (r.scaleMax === 36 && ranges.length === 1));
  return c ? { min: c.min, max: c.max } : null;
}

export interface FundingReference { aid: Map<string, AidPolicy>; scholarships: Scholarship[] }
export async function loadFundingReference(supabase: SupabaseClient): Promise<FundingReference> {
  const [aid, scholarships] = await Promise.all([loadAidPolicies(supabase), loadScholarships(supabase)]);
  return { aid, scholarships };
}

/** The engine's view of one university: verified facts only, plus its funding data. */
export function toFitUniversity(u: UniversityView, ref?: FundingReference): FitUniversity {
  return {
    id: u.id, name: u.name, country: u.country, setting: u.setting, acceptanceRate: u.acceptanceRate, typicalIbPoints: u.typicalIbPoints,
    ibByCourse: u.ibByCourse, qsRank: u.qsRank, tuition: u.tuition, currency: u.currency, studentFacultyRatio: u.studentFacultyRatio,
    courses: u.courses, enrolment: u.enrolment, schoolType: u.schoolType,
    satTotalRange: satTotal(u.satRange), actCompositeRange: actComposite(u.actRange),
    aidPolicy: ref?.aid.get(u.id) ?? null, fundingSchemes: ref ? schemesFor(u, ref.scholarships) : [],
    entranceExams: u.entranceExams ?? [], internships: u.internships, outcomeMajors: u.popularMajors.map((m) => m.major),
  };
}
