// Deterministic university fit scoring (Stage 12). Pure: no I/O, no model call.
// Gemini may phrase these reasons but never computes a score or supplies a fact.
// "Fit" is guidance, NOT an admission probability.

import { FIELDS } from "./compass-fields";
import type { UniversityLife } from "./university-life";
import {
  examApplies, externalRoutes, fundingQuestion, universityFunding, USD_PER_UNIT, type FundingNote, type FundingQuestion, type AidPolicy, type EntranceExam, type FundingQuestionKey, type FundingRoute,
  type IncomeBand, type PrestigePriority, type Scholarship,
} from "./funding";

export type FitBand = "reach" | "target" | "safety";

export interface FitPreferences {
  majors: string[];
  countries: string[];
  setting: "urban" | "suburban" | "rural" | null;
  budgetSensitive: boolean;
  smallClasses: boolean;
  /** Short tags drawn from notes the REQUESTER is allowed to read. */
  noteInterests: string[];
  /** Stage 15. What the student told us about the life they want. */
  life?: UniversityLife | null;
  /** Fields the student's record points to, by where each came from. */
  signals?: { source: SignalSource; label: string; fields: string[] }[];
}
export type SignalSource = "compass" | "activities" | "achievements" | "notes" | "private_notes";

export interface FitStudent {
  ibPredicted: number | null;
  preferences: FitPreferences;
  /** IB predicted grade per subject. */
  predicted?: Record<string, number>;
  // ---- Stage 17. All optional: leaving them out scores exactly as Stage 16 did. ----
  /** Total SAT (400–1600) and ACT composite (1–36) from student_profiles.test_scores. */
  sat?: number | null;
  act?: number | null;
  /** Names of every test on record (test_scores keys), e.g. "JEE Main". Used for entrance exams. */
  testsOnRecord?: string[];
  /** null / missing = not answered: rank gets no extra weight. */
  prestigePriority?: PrestigePriority | null;
  /** Free text, e.g. "Investment banking". student_profiles.career_interest. */
  careerGoal?: string | null;
  /** True when the family needs financial aid (student_priorities.financial_aid_needed). Funding is only assessed then. */
  aidNeeded?: boolean;
  /** Country names as in universities.country, plus "US green card", "UK settled status", "OCI". Empty = unknown. */
  citizenships?: string[] | null;
  residency?: string | null;
  familyIncomeBand?: IncomeBand | null;
  /** Not collected in Stage 17; gender-restricted schemes stay unattached while unknown. */
  gender?: string | null;
  /** ISO date (YYYY-MM-DD). Scholarships whose deadline is before it are skipped. Kept as input so scoring stays pure. */
  today?: string;
}

export interface FitUniversity {
  id: string;
  country: string;
  setting: "urban" | "suburban" | "rural" | null;
  acceptanceRate: number | null;
  typicalIbPoints: number | null;
  /** Requirements by course. When present, only a course matching the student's
      major counts: an Economics offer says nothing about Computer Science. */
  ibByCourse?: { course: string; points: number }[];
  qsRank: number | null;
  tuition: number | null;
  currency: string | null;
  studentFacultyRatio: string | null;
  courses: string[];
  enrolment?: number | null;
  // ---- Stage 17, all optional ----
  name?: string;
  schoolType?: "public" | "private" | null;
  /** Published middle-50% totals (SAT 400–1600, ACT 1–36). */
  satTotalRange?: { min: number; max: number } | null;
  actCompositeRange?: { min: number; max: number } | null;
  aidPolicy?: AidPolicy | null;
  /** Schemes tied to this university plus external ones that name its country (see schemesFor). */
  fundingSchemes?: Scholarship[];
  entranceExams?: EntranceExam[];
  /** Verified outcome text, read for career fit. */
  internships?: string | null;
  outcomeMajors?: string[];
}

export interface FitReason {
  code: string;
  polarity: "positive" | "neutral" | "negative";
  text: string;
}

export type FitLabel = "Reach" | "Target" | "Safety" | "Reach with funding" | "Target with funding" | "Safety with funding";

export interface FitResult {
  universityId: string;
  fitPct: number;
  band: FitBand;
  academic: number;
  course: number;
  offersMajor: boolean;
  reasons: FitReason[];
  // ---- Stage 17. Always set by scoreUniversityFit; optional so older literals still type-check. ----
  /** "Reach", "Target with funding", ... */
  label?: FitLabel;
  /** Verified routes the student qualifies for (only when aid is needed). */
  funding?: FundingRoute[];
  /** What to ask before a route can be judged. */
  fundingQuestions?: FundingQuestionKey[];
  /** Routes in the data that were not attached, and why (counsellor detail). */
  fundingNotAttached?: string[];
  /** Required entrance exams not on the student's record. */
  missingExams?: string[];
  /** false when the university should not be treated as a likely option (a required exam is missing). */
  likely?: boolean;
}

export const FIT_CONFIG = {
  weights: { academic: 34, course: 24, preference: 28, signals: 14 },
  /** Stage 17. Points moved onto QS rank, taken proportionally from the four weights above. */
  prestigeWeight: { low: 0, medium: 8, high: 18 } as Record<PrestigePriority, number>,
  /** Stage 17. Points for career fit (course 70%, verified outcomes 30%) when a career goal is recorded. */
  careerWeight: 8,
  /** Stage 17. Share of the academic score taken by SAT/ACT against a published range,
      when IB was compared with a published requirement / when IB evidence is only provisional. */
  testShare: { withIbRequirement: 0.3, provisional: 0.6 },
  /** Stage 17. Points taken off when a required entrance exam is not on the record. */
  missingExamPenalty: 15,
  /** Stage 17. Aid follows admission: a route is not attached when IB is this far below the published requirement... */
  fundingIbGap: 2,
  /** ...or, at the most selective universities with no published IB figure, below this IB. */
  fundingSelectiveIb: 38,
  safetyMargin: 5,
  /** At or below this acceptance rate a university is always a reach. */
  alwaysReachAcceptance: 20,
  /** Used only where no acceptance rate is verified. */
  alwaysReachQs: 6,
  selectiveQs: 30,
  /** Coarse FX, used ONLY to compare tuition tiers. Never displayed. */
  usdPerUnit: USD_PER_UNIT,
  lowTuitionUsd: 25_000,
  highTuitionUsd: 50_000,
  unknown: 0.5,
  largeFrom: 25_000,
  smallTo: 15_000,
} as const;

import { courseMatch } from "./course-match";
export { courseMatch };

function academicMatch(ib: number | null, u: FitUniversity): { score: number; band: FitBand; reason: FitReason } {
  const cfg = FIT_CONFIG;
  const verySelective =
    u.acceptanceRate !== null
      ? u.acceptanceRate <= cfg.alwaysReachAcceptance
      : u.qsRank !== null && u.qsRank <= cfg.alwaysReachQs;

  if (u.typicalIbPoints !== null && ib !== null) {
    const margin = ib - u.typicalIbPoints;
    const score = Math.max(0, Math.min(1, 0.6 + margin * 0.08));
    const band: FitBand =
      verySelective || margin < 0 ? "reach" : margin >= cfg.safetyMargin ? "safety" : "target";
    return {
      score, band,
      reason: {
        code: "ib_vs_requirement",
        polarity: margin >= 0 ? "positive" : "negative",
        text: `Predicted IB ${ib} against a published typical requirement of ${u.typicalIbPoints}`,
      },
    };
  }
  if (ib === null) {
    const hard = verySelective || (u.typicalIbPoints ?? 0) >= 39;
    const moderate = u.typicalIbPoints !== null || (u.qsRank !== null && u.qsRank > cfg.selectiveQs && u.country !== "United States");
    return {
      score: cfg.unknown,
      band: hard || !moderate ? "reach" : "target",
      reason: { code: "no_prediction", polarity: "neutral", text: "No IB prediction on record yet, so academic match is provisional" },
    };
  }
  if (verySelective) {
    return {
      score: Math.max(0, Math.min(1, 0.4 + (ib - 38) * 0.07)), band: "reach",
      reason: { code: "very_selective", polarity: "neutral", text: "Among the most selective universities here, so always treated as a reach" },
    };
  }
  // Without a verified selectivity figure, never claim a safety.
  if (u.qsRank === null || (u.country === "United States" && u.acceptanceRate === null)) {
    return {
      score: cfg.unknown, band: u.country === "United States" || ib < 36 ? "reach" : "target",
      reason: { code: "selectivity_unverified", polarity: "neutral", text: "Entry selectivity is not yet verified, so academic match is provisional" },
    };
  }
  const selective = u.qsRank <= cfg.selectiveQs;
  return {
    score: Math.max(0, Math.min(1, (selective ? 0.5 : 0.65) + (ib - 38) * 0.06)),
    // Rank alone never earns a "safety": that needs a published requirement.
    band: ib >= (selective ? 38 : 34) ? "target" : "reach",
    reason: { code: "ib_vs_rank", polarity: "neutral", text: `No published IB requirement verified, so predicted IB ${ib} was compared using its QS rank` },
  };
}

// Our own coarse classifications, used to compare and labelled as ours in the UI
// copy. A country with more than one climate says nothing.
const CLIMATE: Record<string, UniversityLife["climate"][]> = { Singapore: ["warm"], "Hong Kong": ["warm"], India: ["warm"], Australia: ["warm", "mild"], "United Kingdom": ["mild"], Netherlands: ["mild"], Canada: ["cold"] };
const REGION: Record<string, UniversityLife["region"]> = { India: "india", Singapore: "asia", "Hong Kong": "asia", "United Kingdom": "uk", Netherlands: "europe", "United States": "us", Canada: "us" };
const REGION_NAME: Record<string, string> = { india: "India", asia: "Asia", uk: "the UK", europe: "Europe", us: "the US or Canada" };
/** 1 match, 0 clash, unknown when we hold no verified figure. Only answered questions count. */
function lifeMatch(l: UniversityLife, u: FitUniversity, funded = false): { parts: number[]; reasons: FitReason[] } {
  const parts: number[] = []; const reasons: FitReason[] = []; const { unknown } = FIT_CONFIG;
  const part = (hit: boolean | null, code: string, yes: string, no?: string, weight = 1) => {
    for (let i = 0; i < weight; i++) parts.push(hit === null ? unknown : hit ? 1 : 0);
    if (hit) reasons.push({ code, polarity: "positive", text: yes }); else if (hit === false && no) reasons.push({ code, polarity: "negative", text: no });
  };
  if (l.setting && l.setting !== "any") {
    const want = { big_city: ["urban"], mid_city: ["urban", "suburban"], small_town: ["rural", "suburban"], campus_town: ["suburban", "rural"] }[l.setting]; const name = { big_city: "big city", mid_city: "mid-size city", small_town: "small town", campus_town: "campus town" }[l.setting];
    part(u.setting === null ? null : want.includes(u.setting), "life_setting", `${u.setting === "urban" ? "In a city" : u.setting === "rural" ? "In a small-town setting" : "Campus setting outside the centre"}, and the answers asked for a ${name}`, `The answers asked for a ${name}, and this is ${u.setting}`, 2);
  }
  if (l.region && l.region !== "anywhere") part(REGION[u.country] === l.region, "life_region", `In ${REGION_NAME[l.region]}, as asked for in University and life`, `Outside ${REGION_NAME[l.region]}, the region asked for in University and life`);
  if (l.size && l.size !== "any") part(u.enrolment == null ? null : l.size === "large" ? u.enrolment >= FIT_CONFIG.largeFrom : u.enrolment <= FIT_CONFIG.smallTo, "life_size", `${l.size === "large" ? "Large" : "Small"}, with ${u.enrolment?.toLocaleString("en-GB")} students`);
  if (l.climate && l.climate !== "any" && CLIMATE[u.country]) part(CLIMATE[u.country]!.includes(l.climate), "life_climate", `A ${l.climate} climate, as asked for`);
  if (l.teaching === "discussion") { const n = u.studentFacultyRatio ? Number.parseInt(u.studentFacultyRatio, 10) : Number.NaN; part(Number.isNaN(n) ? null : n <= 12, "life_teaching", `Student to faculty ratio of ${u.studentFacultyRatio}, which suits small classes and discussion`); }
  if (l.breadth === "single" || l.breadth === "broad") { const system = u.country === "United Kingdom" ? "single" : u.country === "United States" ? "broad" : null; part(system === null ? null : system === l.breadth, "life_breadth", l.breadth === "single" ? "UK degrees go deep in one subject, as asked for" : "US degrees let students explore before choosing, as asked for", l.breadth === "single" ? "US degrees start broad, and the answers asked for one subject in depth" : "UK degrees start in one subject, and the answers asked to explore first"); }
  const cap = l.budget && { under_15k: 15_000, under_30k: 30_000, under_45k: 45_000 }[l.budget as string];
  // Stage 17: with a verified funding route, the budget stops being a penalty.
  if (cap && !funded) { const rate = u.currency ? FIT_CONFIG.usdPerUnit[u.currency] : undefined; part(u.tuition === null || rate === undefined ? null : u.tuition * rate <= cap * FIT_CONFIG.usdPerUnit.GBP!, "life_budget", "Tuition is within the stated budget", "Tuition is above the stated budget"); }
  if (l.venture === "started" || l.venture === "want") part(u.setting === null ? null : u.setting === "urban" && /business|management|econom|comput/i.test(u.courses.join(" ")), "life_venture", "A city university with business or technology courses, which suits someone who wants to start something");
  return { parts, reasons };
}
const AREA: Record<string, RegExp> = { economics: /econom/i, business: /business|econom/i, computer_science: /computer|math/i, ai_engineering: /computer|math/i, engineering: /physics|math|design/i, political_science_sociology: /history|politic|geography|anthropolog/i, psychology: /psycholog|biolog/i, biology_medicine: /biolog|chemist/i };
/** The HL grade that matters most for this major, if predicted. */
export function keyGrade(majors: string[], predicted: Record<string, number>): { subject: string; grade: number } | null {
  const f = FIELDS.find((x) => majors.some((m) => x.match.test(m))); const re = f && AREA[f.subjects[0] ?? ""];
  const hit = re ? Object.entries(predicted).filter(([s]) => re.test(s)).sort((a, b) => Number(/HL/.test(b[0])) - Number(/HL/.test(a[0])) || b[1] - a[1] || a[0].localeCompare(b[0]))[0] : undefined;
  return hit ? { subject: hit[0], grade: hit[1] } : null;
}

function preferenceMatch(p: FitPreferences, u: FitUniversity, funded = false): { score: number; reasons: FitReason[] } {
  const parts: number[] = [];
  const reasons: FitReason[] = [];
  if (p.countries.length) {
    const hit = p.countries.includes(u.country);
    parts.push(hit ? 1 : 0, hit ? 1 : 0); // country counts double
    if (hit) reasons.push({ code: "country", polarity: "positive", text: `In a preferred country: ${u.country}` });
    else reasons.push({ code: "country", polarity: "negative", text: `${u.country} is not among the preferred countries` });
  }
  if (p.setting) {
    if (u.setting === null) parts.push(FIT_CONFIG.unknown);
    else {
      const hit = u.setting === p.setting;
      parts.push(hit ? 1 : 0);
      if (hit) reasons.push({ code: "setting", polarity: "positive", text: `Matches the preferred ${p.setting} setting` });
    }
  }
  if (p.budgetSensitive && !funded) {
    const rate = u.currency ? FIT_CONFIG.usdPerUnit[u.currency] : undefined;
    if (u.tuition === null || rate === undefined) {
      parts.push(FIT_CONFIG.unknown);
      reasons.push({ code: "budget_unknown", polarity: "neutral", text: "International tuition is not yet verified" });
    } else {
      const usd = u.tuition * rate;
      const tier = usd <= FIT_CONFIG.lowTuitionUsd ? 1 : usd <= FIT_CONFIG.highTuitionUsd ? 0.5 : 0;
      parts.push(tier);
      if (tier === 1) reasons.push({ code: "budget", polarity: "positive", text: "Tuition is in the lower range of this list" });
      if (tier === 0) reasons.push({ code: "budget", polarity: "negative", text: "Tuition is in the higher range, and funding matters" });
    }
  }
  if (p.smallClasses) {
    const n = u.studentFacultyRatio ? Number.parseInt(u.studentFacultyRatio, 10) : Number.NaN;
    parts.push(Number.isNaN(n) ? FIT_CONFIG.unknown : n <= 10 ? 1 : 0.3);
    if (n <= 10) reasons.push({ code: "class_size", polarity: "positive", text: `Student to faculty ratio of ${u.studentFacultyRatio}` });
  }
  if (p.life) { const l = lifeMatch(p.life, u, funded); parts.push(...l.parts); reasons.push(...l.reasons); }
  const score = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : FIT_CONFIG.unknown;
  return { score, reasons };
}

export function ibReference(majors: string[], u: FitUniversity): { points: number; course: string | null } | null {
  if (u.ibByCourse?.length) {
    const hit = u.ibByCourse.map((c) => ({ c, m: courseMatch(majors, [c.course]) ?? 0 })).filter((x) => x.m > 0).sort((a, b) => b.m - a.m)[0];
    return hit ? { points: hit.c.points, course: hit.c.course } : null;
  }
  return u.typicalIbPoints === null ? null : { points: u.typicalIbPoints, course: null };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const isVerySelective = (u: FitUniversity) =>
  u.acceptanceRate !== null ? u.acceptanceRate <= FIT_CONFIG.alwaysReachAcceptance : u.qsRank !== null && u.qsRank <= FIT_CONFIG.alwaysReachQs;

/** SAT or ACT against a PUBLISHED middle-50% range. Without a range, a score says nothing here. */
export function testEvidence(student: Pick<FitStudent, "sat" | "act">, u: Pick<FitUniversity, "satTotalRange" | "actCompositeRange">): { score: number; position: "below" | "within" | "above"; mid: boolean; reason: FitReason } | null {
  const one = (x: number | null | undefined, r: { min: number; max: number } | null | undefined, name: string) => {
    if (x == null || !r || r.max <= r.min) return null;
    const mid = (r.min + r.max) / 2;
    const score = clamp01(0.6 + ((x - mid) / (r.max - r.min)) * 0.3);
    const position = x < r.min ? "below" as const : x > r.max ? "above" as const : "within" as const;
    const text = `${name} ${x} against a published middle range of ${r.min}–${r.max}`;
    return { score, position, mid: x >= mid, reason: { code: "test_vs_range", polarity: position === "below" ? "negative" as const : "positive" as const, text } };
  };
  const all = [one(student.sat, u.satTotalRange, "SAT"), one(student.act, u.actCompositeRange, "ACT")].filter((x) => x !== null);
  return all.sort((a, b) => b.score - a.score)[0] ?? null;
}

const rankScore = (qs: number | null) => (qs === null ? FIT_CONFIG.unknown : clamp01(1 - Math.log(Math.max(1, qs)) / Math.log(400)));

// Careers named in words, as fields. Only what a career goal plainly says; unrecognised text adds nothing.
const CAREER: [RegExp, string[]][] = [
  [/bank|consult|invest|trading|wealth/i, ["economics", "finance", "business"]], [/software|developer|tech\b|\bit\b|programm/i, ["computer_science"]],
  [/\bdata\b|machine learning|\bai\b/i, ["ai", "computer_science", "mathematics"]], [/diplomac|civil service|public sector|foreign service|\bngo\b/i, ["politics", "public_policy"]],
  [/doctor|surgeon|physician|\bmbbs\b/i, ["medicine"]], [/start.*business|own business|entrepreneur|startup|family business/i, ["business"]],
  [/lawyer|attorney|barrister|solicitor|advocate|judge/i, ["law"]], [/engineer(?!ing)/i, ["engineering"]], [/architect/i, ["architecture"]],
  [/psychologist|therapist|counsell?or/i, ["psychology"]],
  [/conservation|wildlife/i, ["environment", "biology"]], [/aerospace|aviation/i, ["mechanical", "physics"]],
];
/** Fields a career goal points to (field names). */
export function careerFields(goal: string | null | undefined): string[] {
  if (!goal?.trim()) return [];
  const ids = new Set([...FIELDS.filter((f) => f.match.test(goal)).map((f) => f.id), ...CAREER.filter(([re]) => re.test(goal)).flatMap(([, f]) => f)]);
  return FIELDS.filter((f) => ids.has(f.id)).map((f) => f.name);
}
function careerMatch(goal: string, fields: string[], u: FitUniversity): { score: number; reasons: FitReason[] } {
  const reasons: FitReason[] = [];
  const course = fields.reduce<number | null>((best, f) => { const m = courseMatch([f], u.courses); return m === null ? best : Math.max(best ?? 0, m); }, null);
  if (course !== null && course > 0) reasons.push({ code: "career_course", polarity: "positive", text: `Teaches ${fields[0]}, which leads towards ${goal}` });
  const outcomeText = [u.internships ?? "", ...(u.outcomeMajors ?? [])].join(" ");
  const fieldRes = FIELDS.filter((f) => fields.includes(f.name)).map((f) => f.match);
  const outcome = outcomeText.trim() ? (fieldRes.some((re) => re.test(outcomeText)) ? 1 : 0.3) : FIT_CONFIG.unknown;
  if (outcome === 1) reasons.push({ code: "career_outcome", polarity: "positive", text: `Its verified outcomes include work related to ${goal}` });
  return { score: 0.7 * (course ?? FIT_CONFIG.unknown) + 0.3 * outcome, reasons };
}

const examKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** A required exam counts as on record when any test name on record names it. */
export function examOnRecord(exam: string, tests: string[]): boolean {
  const e = examKey(exam); const token = e.split(" ")[0] ?? "";
  return tests.some((t) => { const k = examKey(t); return !!k && (k.includes(e) || e.includes(k) || (token.length >= 3 && k.split(" ").includes(token))); });
}

const BAND_LABEL: Record<FitBand, "Reach" | "Target" | "Safety"> = { reach: "Reach", target: "Target", safety: "Safety" };

export function scoreUniversityFit(student: FitStudent, u: FitUniversity, parts = false): FitResult & { pref?: number; signals?: number; courseRaw?: number | null; raw?: number } {
  const cfg = FIT_CONFIG; const { weights, unknown } = cfg;
  const p = student.preferences;
  const ref = ibReference(p.majors, u);
  const ac = academicMatch(student.ibPredicted, { ...u, typicalIbPoints: ref?.points ?? null });
  if (ac.reason.code === "ib_vs_requirement" && ref?.course) ac.reason.text += ` for ${ref.course}`;
  const course = courseMatch(p.majors, u.courses);
  // Each source of interest counts once, however many fields it names.
  const groups = [...(p.noteInterests.length ? [{ source: null, label: "", fields: p.noteInterests }] : []), ...(p.signals ?? []).filter((s) => s.fields.length)];
  const hits = groups.map((g) => ({ g, m: courseMatch(g.fields, u.courses) }));
  const signals = hits.length ? hits.reduce((n, h) => n + (h.m ?? unknown), 0) / hits.length : unknown;
  const kg = keyGrade(p.majors, student.predicted ?? {});
  if (kg) ac.score = clamp01(ac.score + (kg.grade - 5) * 0.06);

  // Stage 17: SAT/ACT is academic evidence, but only against a published range.
  const test = testEvidence(student, u);
  const ibCompared = ac.reason.code === "ib_vs_requirement";
  if (test) {
    const share = ibCompared ? cfg.testShare.withIbRequirement : cfg.testShare.provisional;
    ac.score = clamp01((1 - share) * ac.score + share * test.score);
    if (test.position === "below") ac.band = "reach";
    else if (!ibCompared && ac.band === "reach" && test.mid && !isVerySelective(u)) ac.band = "target"; // a published range never earns a "safety" on its own
  }

  // Aid follows admission: a route is never attached where the record shows a far reach.
  const ibGapAgainst = ibCompared && student.ibPredicted !== null && ref ? student.ibPredicted < ref.points - cfg.fundingIbGap : ac.reason.code === "very_selective" && student.ibPredicted !== null && student.ibPredicted < cfg.fundingSelectiveIb;
  const ibFor = (ibCompared || ac.reason.code === "very_selective") && !ibGapAgainst;
  const testAgainst = test?.position === "below"; const testFor = test !== null && !testAgainst;
  // Eligibility first (Stage 17 Phase 2): unknown admissibility is not a pass. With
  // no verified IB requirement, selectivity or test range to check the student
  // against, a route is not attached; the counsellor sees why.
  const evidence = ibCompared || ac.reason.code === "very_selective" || test !== null;
  const plausible = !evidence
    ? { ok: false, why: "aid follows admission, and there is no verified entry requirement, selectivity or test range on record to check the student against" }
    : (ibGapAgainst || testAgainst) && !(ibFor || testFor)
      ? { ok: false, why: ibGapAgainst ? "aid follows admission, and the predicted IB is well below what this university asks for" : "aid follows admission, and the SAT/ACT is below this university's published range" }
      : { ok: true };

  const funding = student.aidNeeded
    ? universityFunding(
        { ibPredicted: student.ibPredicted, sat: student.sat ?? null, citizenships: student.citizenships ?? [], residency: student.residency ?? null, familyIncomeBand: student.familyIncomeBand ?? null, gender: student.gender ?? null, majors: p.majors },
        { id: u.id, name: u.name, country: u.country, schoolType: u.schoolType ?? null, tuition: u.tuition, currency: u.currency, aidPolicy: u.aidPolicy ?? null, scholarships: u.fundingSchemes ?? [] },
        plausible, { today: student.today },
      )
    : null;
  const funded = Boolean(funding?.routes.length);
  const pref = preferenceMatch(p, u, funded);

  // Stage 17: prestige and career take weight proportionally from the four Stage 12 weights.
  const prestigeW = student.prestigePriority ? cfg.prestigeWeight[student.prestigePriority] : 0;
  const cFields = careerFields(student.careerGoal);
  const career = cFields.length ? careerMatch(student.careerGoal!.trim(), cFields, u) : null;
  const careerW = career ? cfg.careerWeight : 0;
  const scale = (100 - prestigeW - careerW) / 100;

  const reasons: FitReason[] = [ac.reason];
  if (test) reasons.push(test.reason);
  if (course === null) reasons.push({ code: "course_unverified", polarity: "neutral", text: "Course list is not yet verified" });
  else if (course > 0) reasons.push({ code: "course", polarity: "positive", text: course === 1 ? `Offers ${p.majors.join(" / ")}` : `Offers a course closely related to ${p.majors.join(" / ")}` });
  else reasons.push({ code: "course_absent", polarity: "negative", text: `No ${p.majors.join(" / ")} course on its verified list` });
  if (kg) reasons.push({ code: "subject_grade", polarity: kg.grade >= 6 ? "positive" : "neutral", text: `Predicted ${kg.grade} in ${kg.subject}, the subject closest to the course` });
  if (prestigeW && u.qsRank !== null && u.qsRank <= cfg.selectiveQs * 2) reasons.push({ code: "prestige", polarity: "positive", text: `Ranked ${u.qsRank} in the QS World University Rankings, and ranking matters to the student` });
  if (career) reasons.push(...career.reasons);
  reasons.push(...pref.reasons);
  for (const { g, m } of hits) { const f = g.source && m ? g.fields.find((x) => courseMatch([x], u.courses)) : null; if (f) reasons.push({ code: `signal_${g.source}`, polarity: "positive", text: `Teaches ${f}, which ${g.label}` }); }
  for (const r of funding?.routes ?? []) reasons.push({ code: "funding_route", polarity: "positive", text: `Funding route: ${r.route}` });
  if (student.aidNeeded && !funded && funding?.questions.length) reasons.push({ code: "funding_unknown", polarity: "neutral", text: "A funding route may exist here, but it can't be judged until the questions below are answered" });

  // Entrance exams: a required exam missing from the record means this is not a likely option.
  // Only the exams that apply to this student (curriculum, IB, citizenship), and not already on record.
  const curriculum = student.ibPredicted != null || Object.keys(student.predicted ?? {}).length ? "IB" : null;
  const missingExams = (u.entranceExams ?? []).filter((e) => examApplies(e, { ibPredicted: student.ibPredicted, citizenships: student.citizenships, curriculum }) && !examOnRecord(e.exam, student.testsOnRecord ?? []));
  for (const e of missingExams) reasons.push({ code: "entrance_exam_missing", polarity: "negative", text: `Requires the ${e.exam}${e.requiredFor ? ` (${e.requiredFor})` : ""}, which is not on the record yet` });
  const band: FitBand = missingExams.length ? "reach" : ac.band;

  let total = scale * (ac.score * weights.academic + (course ?? unknown) * weights.course + pref.score * weights.preference + signals * weights.signals)
    + prestigeW * rankScore(u.qsRank) + careerW * (career?.score ?? 0);
  if (missingExams.length) total = Math.max(0, total - cfg.missingExamPenalty);
  return {
    universityId: u.id,
    fitPct: Math.round(total),
    band,
    academic: ac.score,
    course: course ?? 0,
    offersMajor: (course ?? 0) > 0,
    reasons,
    label: funded ? `${BAND_LABEL[band]} with funding` : BAND_LABEL[band],
    funding: funding?.routes ?? [],
    fundingQuestions: funding?.questions ?? [],
    fundingNotAttached: funding?.notAttached ?? [],
    missingExams: missingExams.map((e) => e.exam),
    likely: !missingExams.length,
    ...(parts ? { pref: pref.score, signals, courseRaw: course, raw: total } : {}),
  };
}

export type RankMode = "matches" | "competitive" | "major";
export const COMPETITIVE_MIN_FIT = 50;

/** The three chips. Stable and deterministic: ties break on university id. */
export function rankFits(results: FitResult[], mode: RankMode): FitResult[] {
  const tie = (a: FitResult, b: FitResult) => b.fitPct - a.fitPct || a.universityId.localeCompare(b.universityId);
  if (mode === "major") return results.filter((r) => r.offersMajor).sort((a, b) => b.course - a.course || tie(a, b));
  if (mode === "competitive") {
    const order: Record<FitBand, number> = { safety: 0, target: 1, reach: 2 };
    return results
      .filter((r) => r.band !== "reach" && r.likely !== false && r.fitPct >= COMPETITIVE_MIN_FIT)
      .sort((a, b) => order[a.band] - order[b.band] || b.academic - a.academic || tie(a, b));
  }
  return [...results].sort(tie);
}

// ---- Stage 17: the whole list, with funding ------------------------------------
export interface Recommendation {
  results: FitResult[];
  /** One line per verified route the student qualifies for, in ranking order. */
  fundingNotes: FundingNote[];
  /** Asked instead of guessing, only when an answer could unlock a route. */
  questions: FundingQuestion[];
  /** External schemes with no stated destination that the student qualifies for. */
  externalRoutes: FundingRoute[];
  /** Requested universities we hold no profile for: reported, never invented. */
  noProfile: string[];
}

/**
 * Score, rank and attach funding. `externalSchemes` are scholarships rows with
 * university_id null; ones naming destination countries should already be in each
 * university's `fundingSchemes` (schemesFor). `requested` are names the caller asked about.
 */
export function recommend(
  student: FitStudent, universities: FitUniversity[],
  opts: { mode?: RankMode; externalSchemes?: Scholarship[]; requested?: string[] } = {},
): Recommendation {
  const ranked = rankFits(universities.map((u) => scoreUniversityFit(student, u)), opts.mode ?? "matches");
  const byId = new Map(universities.map((u) => [u.id, u]));
  const fundingNotes: FundingNote[] = ranked.flatMap((r) => (r.funding ?? []).map((f) => ({
    university: byId.get(r.universityId)?.name ?? r.universityId, universityId: r.universityId,
    route: f.route, kind: f.kind, qualifiesBecause: f.qualifiesBecause.join("; "), sourceUrl: f.sourceUrl,
  })));
  const ext = student.aidNeeded
    ? externalRoutes({ ibPredicted: student.ibPredicted, sat: student.sat ?? null, citizenships: student.citizenships ?? [], residency: student.residency ?? null, familyIncomeBand: student.familyIncomeBand ?? null, gender: student.gender ?? null, majors: student.preferences.majors }, opts.externalSchemes ?? [], { today: student.today })
    : { routes: [], questions: [] };
  const keys = new Set([...ranked.flatMap((r) => r.fundingQuestions ?? []), ...ext.questions]);
  const order: FundingQuestionKey[] = ["citizenship", "family_income", "residency"];
  const names = new Set(universities.map((u) => (u.name ?? "").trim().toLowerCase()).filter(Boolean));
  return {
    results: ranked, fundingNotes, externalRoutes: ext.routes,
    questions: order.filter((k) => keys.has(k)).map(fundingQuestion),
    noProfile: (opts.requested ?? []).filter((n) => !names.has(n.trim().toLowerCase())),
  };
}

// ---- Trace (Stage 15 A8) ----------------------------------------------------
export type InputCategory = "compass" | "life" | "profile" | "grades" | "activities" | "achievements" | "notes" | "private_notes" | "priorities";
/** The same student with one kind of input unknown. */
export function withoutInput(s: FitStudent, c: InputCategory): FitStudent {
  const p = s.preferences;
  if (c === "life") return { ...s, preferences: { ...p, life: null } };
  // Stage 17 inputs join the nearest existing category, so the trace UI needs no new labels.
  if (c === "grades") return { ...s, ibPredicted: null, predicted: {}, sat: null, act: null };
  if (c === "profile") return { ...s, careerGoal: null, preferences: { ...p, majors: [], countries: [] } };
  if (c === "priorities") return { ...s, prestigePriority: null, aidNeeded: false, preferences: { ...p, setting: null, budgetSensitive: false, smallClasses: false } };
  return { ...s, preferences: { ...p, signals: (p.signals ?? []).filter((x) => x.source !== c) } };
}
export const INPUT_CATEGORIES: InputCategory[] = ["compass", "life", "profile", "grades", "activities", "achievements", "notes", "private_notes", "priorities"];
/** How many points each kind of input added or took away here. Recomputed, never estimated. */
export function traceFit(s: FitStudent, u: FitUniversity): Partial<Record<InputCategory, number>> {
  const exact = (x: FitStudent) => scoreUniversityFit(x, u, true).raw!;
  const full = exact(s);
  return Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => { const d = Math.round((full - exact(withoutInput(s, c))) * 10) / 10; return d ? [[c, d]] : []; }));
}
