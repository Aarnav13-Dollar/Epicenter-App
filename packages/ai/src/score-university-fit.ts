// Deterministic university fit scoring (Stage 12). Pure: no I/O, no model call.
// Gemini may phrase these reasons but never computes a score or supplies a fact.
// "Fit" is guidance, NOT an admission probability.

import { FIELDS } from "./compass-fields";
import type { UniversityLife } from "./university-life";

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
}

export interface FitReason {
  code: string;
  polarity: "positive" | "neutral" | "negative";
  text: string;
}

export interface FitResult {
  universityId: string;
  fitPct: number;
  band: FitBand;
  academic: number;
  course: number;
  offersMajor: boolean;
  reasons: FitReason[];
}

export const FIT_CONFIG = {
  weights: { academic: 34, course: 24, preference: 28, signals: 14 },
  safetyMargin: 5,
  /** At or below this acceptance rate a university is always a reach. */
  alwaysReachAcceptance: 20,
  /** Used only where no acceptance rate is verified. */
  alwaysReachQs: 6,
  selectiveQs: 30,
  /** Coarse FX, used ONLY to compare tuition tiers. Never displayed. */
  usdPerUnit: { USD: 1, GBP: 1.3, EUR: 1.1, CAD: 0.73, AUD: 0.66, SGD: 0.75, HKD: 0.128, INR: 0.012 } as Record<string, number>,
  lowTuitionUsd: 25_000,
  highTuitionUsd: 50_000,
  unknown: 0.5,
  largeFrom: 25_000,
  smallTo: 15_000,
} as const;

// Major families, so "Biochemistry" matches "Biological Sciences" and so on.
const FAMILIES: string[][] = [
  ["economics", "econometrics", "baecon"],
  ["politic", "government", "international relations", "public policy"],
  ["computer science", "computing", "software", "informatics"],
  ["biochemistry", "biology", "biological", "molecular", "natural sciences"],
  ["chemistry", "natural sciences"],
  ["physics", "natural sciences"],
  ["mathematics", "mathematical", "statistics"],
  ["business", "management", "commerce", "finance"],
  ["psycholog"],
  ["engineering"],
  ["law", "llb"],
  ["history"],
  ["english", "literature"],
  ["philosophy"],
  ["architect"],
  ["media", "film"],
];

/** 1 = named match, 0.7 = same family, 0 = listed but absent, null = unverified. */
export function courseMatch(majors: string[], courses: string[]): number | null {
  if (!courses.length || !majors.length) return null;
  const list = courses.map((c) => c.toLowerCase());
  let best = 0;
  for (const major of majors) {
    const m = major.toLowerCase().trim();
    if (!m) continue;
    if (list.some((c) => c.includes(m))) return 1;
    const family = FAMILIES.filter((f) => f.some((k) => m.includes(k))).flat();
    if (family.some((k) => list.some((c) => c.includes(k)))) best = 0.7;
  }
  return best;
}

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
function lifeMatch(l: UniversityLife, u: FitUniversity): { parts: number[]; reasons: FitReason[] } {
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
  if (cap) { const rate = u.currency ? FIT_CONFIG.usdPerUnit[u.currency] : undefined; part(u.tuition === null || rate === undefined ? null : u.tuition * rate <= cap * FIT_CONFIG.usdPerUnit.GBP!, "life_budget", "Tuition is within the stated budget", "Tuition is above the stated budget"); }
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

function preferenceMatch(p: FitPreferences, u: FitUniversity): { score: number; reasons: FitReason[] } {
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
  if (p.budgetSensitive) {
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
  if (p.life) { const l = lifeMatch(p.life, u); parts.push(...l.parts); reasons.push(...l.reasons); }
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

export function scoreUniversityFit(student: FitStudent, u: FitUniversity, parts = false): FitResult & { pref?: number; signals?: number; courseRaw?: number | null } {
  const { weights, unknown } = FIT_CONFIG;
  const p = student.preferences;
  const ref = ibReference(p.majors, u);
  const ac = academicMatch(student.ibPredicted, { ...u, typicalIbPoints: ref?.points ?? null });
  if (ac.reason.code === "ib_vs_requirement" && ref?.course) ac.reason.text += ` for ${ref.course}`;
  const course = courseMatch(p.majors, u.courses);
  const pref = preferenceMatch(p, u);
  // Each source of interest counts once, however many fields it names.
  const groups = [...(p.noteInterests.length ? [{ source: null, label: "", fields: p.noteInterests }] : []), ...(p.signals ?? []).filter((s) => s.fields.length)];
  const hits = groups.map((g) => ({ g, m: courseMatch(g.fields, u.courses) }));
  const signals = hits.length ? hits.reduce((n, h) => n + (h.m ?? unknown), 0) / hits.length : unknown;
  const kg = keyGrade(p.majors, student.predicted ?? {});
  if (kg) ac.score = Math.max(0, Math.min(1, ac.score + (kg.grade - 5) * 0.06));

  const reasons: FitReason[] = [ac.reason];
  if (course === null) reasons.push({ code: "course_unverified", polarity: "neutral", text: "Course list is not yet verified" });
  else if (course > 0) reasons.push({ code: "course", polarity: "positive", text: course === 1 ? `Offers ${p.majors.join(" / ")}` : `Offers a course closely related to ${p.majors.join(" / ")}` });
  else reasons.push({ code: "course_absent", polarity: "negative", text: `No ${p.majors.join(" / ")} course on its verified list` });
  if (kg) reasons.push({ code: "subject_grade", polarity: kg.grade >= 6 ? "positive" : "neutral", text: `Predicted ${kg.grade} in ${kg.subject}, the subject closest to the course` });
  reasons.push(...pref.reasons);
  for (const { g, m } of hits) { const f = g.source && m ? g.fields.find((x) => courseMatch([x], u.courses)) : null; if (f) reasons.push({ code: `signal_${g.source}`, polarity: "positive", text: `Teaches ${f}, which ${g.label}` }); }

  const total = ac.score * weights.academic + (course ?? unknown) * weights.course + pref.score * weights.preference + signals * weights.signals;
  return {
    universityId: u.id,
    fitPct: Math.round(total),
    band: ac.band,
    academic: ac.score,
    course: course ?? 0,
    offersMajor: (course ?? 0) > 0,
    reasons,
    ...(parts ? { pref: pref.score, signals, courseRaw: course } : {}),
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
      .filter((r) => r.band !== "reach" && r.fitPct >= COMPETITIVE_MIN_FIT)
      .sort((a, b) => order[a.band] - order[b.band] || b.academic - a.academic || tie(a, b));
  }
  return [...results].sort(tie);
}

// ---- Trace (Stage 15 A8) ----------------------------------------------------
export type InputCategory = "compass" | "life" | "profile" | "grades" | "activities" | "achievements" | "notes" | "private_notes" | "priorities";
/** The same student with one kind of input unknown. */
export function withoutInput(s: FitStudent, c: InputCategory): FitStudent {
  const p = s.preferences;
  if (c === "life") return { ...s, preferences: { ...p, life: null } };
  if (c === "grades") return { ...s, ibPredicted: null, predicted: {} };
  if (c === "profile") return { ...s, preferences: { ...p, majors: [], countries: [] } };
  if (c === "priorities") return { ...s, preferences: { ...p, setting: null, budgetSensitive: false, smallClasses: false } };
  return { ...s, preferences: { ...p, signals: (p.signals ?? []).filter((x) => x.source !== c) } };
}
export const INPUT_CATEGORIES: InputCategory[] = ["compass", "life", "profile", "grades", "activities", "achievements", "notes", "private_notes", "priorities"];
/** How many points each kind of input added or took away here. Recomputed, never estimated. */
export function traceFit(s: FitStudent, u: FitUniversity): Partial<Record<InputCategory, number>> {
  const exact = (x: FitStudent) => { const { weights, unknown } = FIT_CONFIG; const r = scoreUniversityFit(x, u, true); return r.academic * weights.academic + (r.courseRaw ?? unknown) * weights.course + r.pref! * weights.preference + r.signals! * weights.signals; };
  const full = exact(s);
  return Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => { const d = Math.round((full - exact(withoutInput(s, c))) * 10) / 10; return d ? [[c, d]] : []; }));
}
