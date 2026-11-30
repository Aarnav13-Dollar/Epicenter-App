import type { UniversityView } from "@/lib/university-data";

export const TABS = ["overview", "admissions", "academics", "costs", "student-body", "programs"] as const;
export type Tab = (typeof TABS)[number];
export const TAB_LABELS: Record<Tab, string> = { overview: "Overview", admissions: "Admissions", academics: "Academics", costs: "Costs", "student-body": "Student body", programs: "Programs" };
export const parseTab = (t: string | undefined): Tab => ((TABS as readonly string[]).includes(t ?? "") ? (t as Tab) : "overview");

/** A tab exists only when it has verified content. */
export function availableTabs(u: UniversityView): Tab[] {
  const has: Record<Tab, boolean> = {
    overview: true,
    admissions: Boolean(u.satRange.length || u.actRange.length || u.ibText || u.ibByCourse.length || u.applicationSystem || u.deadlines || u.requiredDocuments.length || u.rankingHistory.some((h) => h.points.length >= 3)),
    academics: Boolean(u.studentFacultyRatio || u.classSizeNote),
    costs: Boolean(u.costs.length || u.tuition !== null || u.scholarships.length || u.netPrice),
    "student-body": Boolean(u.enrolment !== null || u.internationalPct !== null || u.setting),
    programs: Boolean(u.courses.length || u.popularMajors.length),
  };
  return TABS.filter((t) => has[t]);
}
export const showPastYears = (u: UniversityView) => u.acceptanceHistory.length >= 3;
/** Twenty figures: how much of each is filled. 4.6% fills 0.92 of the first. */
export const pictogram = (rate: number) => Array.from({ length: 20 }, (_, i) => Math.max(0, Math.min(1, (rate / 100) * 20 - i)));
/** Where a value sits on a scale, 0-100. */
export const position = (v: number, min: number, max: number) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));

/** Shown when no AI summary exists. Assembled from verified fields: not AI. */
export function factSummary(u: UniversityView): string {
  const kind = u.institutionType ? `${u.institutionType.toLowerCase()} university` : "university";
  const first = `${u.name} is a ${kind}${u.city ? ` in ${u.city}, ${u.country}` : ` in ${u.country}`}${u.founded ? `, dating from ${u.founded}` : ""}.`;
  const facts = [
    u.acceptanceRate !== null ? `it admits ${u.acceptanceRate}% of applicants` : null,
    u.studentFacultyRatio ? `the student to faculty ratio is ${u.studentFacultyRatio}` : null,
  ].filter(Boolean).join(", and ");
  const courses = u.flagship.length >= 3 ? ` Courses include ${u.flagship.slice(0, 3).map((c) => c.replace(/ (BSc|BA|BEng|MEng|LLB|MA)\b.*$/, "")).join("; ")}.` : "";
  return `${first}${facts ? ` ${facts[0].toUpperCase()}${facts.slice(1)}.` : ""}${courses}`;
}

// RBI/FBIL reference rates, rupees per unit. Other currencies show no conversion.
export const INR_RATE = { date: "27 November 2026", perUnit: { USD: 92.9139, GBP: 121.9563, EUR: 102.0086 } as Record<string, number> };
export function inr(amount: number, currency: string): string | null {
  const r = INR_RATE.perUnit[currency];
  return r ? `≈ ₹${(Math.round((amount * r) / 1000) * 1000).toLocaleString("en-IN")}` : null;
}
export const money = (n: number, currency: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(n);
