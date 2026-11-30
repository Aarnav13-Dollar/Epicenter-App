// Deterministic university fit scoring (Stage 12). Pure: no I/O, no model call.
// Gemini may phrase these reasons but never computes a score or supplies a fact.
// "Fit" is guidance, NOT an admission probability.

export type FitBand = "reach" | "target" | "safety";

export interface FitPreferences {
  majors: string[];
  countries: string[];
  setting: "urban" | "suburban" | "rural" | null;
  budgetSensitive: boolean;
  smallClasses: boolean;
  /** Short tags drawn from notes the REQUESTER is allowed to read. */
  noteInterests: string[];
}

export interface FitStudent {
  ibPredicted: number | null;
  preferences: FitPreferences;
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
  weights: { academic: 40, course: 30, preference: 20, signals: 10 },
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

export function scoreUniversityFit(student: FitStudent, u: FitUniversity): FitResult {
  const { weights, unknown } = FIT_CONFIG;
  const p = student.preferences;
  const ref = ibReference(p.majors, u);
  const ac = academicMatch(student.ibPredicted, { ...u, typicalIbPoints: ref?.points ?? null });
  if (ac.reason.code === "ib_vs_requirement" && ref?.course) ac.reason.text += ` for ${ref.course}`;
  const course = courseMatch(p.majors, u.courses);
  const pref = preferenceMatch(p, u);
  const signals = p.noteInterests.length ? (courseMatch(p.noteInterests, u.courses) ?? unknown) : unknown;

  const reasons: FitReason[] = [ac.reason];
  if (course === null) reasons.push({ code: "course_unverified", polarity: "neutral", text: "Course list is not yet verified" });
  else if (course > 0) reasons.push({ code: "course", polarity: "positive", text: course === 1 ? `Offers ${p.majors.join(" / ")}` : `Offers a course closely related to ${p.majors.join(" / ")}` });
  else reasons.push({ code: "course_absent", polarity: "negative", text: `No ${p.majors.join(" / ")} course on its verified list` });
  reasons.push(...pref.reasons);

  const total = ac.score * weights.academic + (course ?? unknown) * weights.course + pref.score * weights.preference + signals * weights.signals;
  return {
    universityId: u.id,
    fitPct: Math.round(total),
    band: ac.band,
    academic: ac.score,
    course: course ?? 0,
    offersMajor: (course ?? 0) > 0,
    reasons,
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
