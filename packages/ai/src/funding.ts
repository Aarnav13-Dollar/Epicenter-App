// Funding routes and eligibility (Stage 17, decision 2026-12-17-funding-aware-recommendations).
// Pure and deterministic: no I/O, no model call. Every fact it uses comes from a
// verified row (scholarships, university_aid_policy, university_profiles), each
// with its own official source. Gemini never supplies a fact here.
//
// The rule counsellors follow: ELIGIBILITY BEFORE FUNDING. A route is attached
// only when every criterion passes. When an unknown answer (citizenship, family
// income, residency) is the only thing standing between the student and a route,
// we return a question instead of guessing. Showing a route to a student who does
// not qualify is the one mistake this module must never make.

import { courseMatch } from "./course-match";

// ---- Profile vocabulary ------------------------------------------------------

/** Annual household income, USD-equivalent bands. Stored in student_profiles.family_income_band. */
export type IncomeBand = "under_10k" | "10k_30k" | "30k_60k" | "60k_100k" | "100k_200k" | "over_200k" | "prefer_not_to_say";
export const INCOME_BANDS: { value: IncomeBand; label: string; minUsd: number | null; maxUsd: number | null }[] = [
  { value: "under_10k", label: "Under $10,000 a year (about ₹8.5 lakh)", minUsd: 0, maxUsd: 10_000 },
  { value: "10k_30k", label: "$10,000 to $30,000 (about ₹8.5 to 25 lakh)", minUsd: 10_000, maxUsd: 30_000 },
  { value: "30k_60k", label: "$30,000 to $60,000 (about ₹25 to 50 lakh)", minUsd: 30_000, maxUsd: 60_000 },
  { value: "60k_100k", label: "$60,000 to $100,000 (about ₹50 lakh to ₹85 lakh)", minUsd: 60_000, maxUsd: 100_000 },
  { value: "100k_200k", label: "$100,000 to $200,000 (about ₹85 lakh to ₹1.7 crore)", minUsd: 100_000, maxUsd: 200_000 },
  { value: "over_200k", label: "Over $200,000 (about ₹1.7 crore)", minUsd: 200_000, maxUsd: null },
  { value: "prefer_not_to_say", label: "I'd rather not say", minUsd: null, maxUsd: null },
];
export const isIncomeBand = (v: unknown): v is IncomeBand => INCOME_BANDS.some((b) => b.value === v);

export type PrestigePriority = "low" | "medium" | "high";
export const PRESTIGE_PRIORITIES: PrestigePriority[] = ["low", "medium", "high"];

/** Statuses stored alongside country names in student_profiles.citizenships and scholarship arrays. */
export const CITIZENSHIP_STATUSES = ["US green card", "UK settled status", "OCI"] as const;

/** Coarse FX, used ONLY to compare amounts (tuition tiers, income caps). Never displayed. */
export const USD_PER_UNIT: Record<string, number> = { USD: 1, GBP: 1.3, EUR: 1.1, CHF: 1.15, CAD: 0.73, AUD: 0.66, SGD: 0.75, HKD: 0.128, INR: 0.012, JPY: 0.0068, KRW: 0.00073, NZD: 0.6 };
export const toUsd = (amount: number | null | undefined, currency: string | null | undefined): number | null => {
  if (amount === null || amount === undefined || !currency) return null;
  const rate = USD_PER_UNIT[currency.toUpperCase()];
  return rate === undefined ? null : amount * rate;
};

// ---- Reference data, as the engine sees it ----------------------------------

export interface Scholarship {
  id: string;
  /** null = an external scheme (government, foundation). */
  universityId: string | null;
  provider: string; name: string; kind: "need" | "merit" | "need_and_merit";
  amountText?: string | null; deadlineText?: string | null; deadline?: string | null;
  minIb?: number | null; minSat?: number | null;
  /** null = any citizenship. */
  citizenshipsAllowed?: string[] | null; citizenshipsExcluded?: string[];
  /** null = no residency rule. */
  residencyRequired?: string[] | null;
  incomeCap?: number | null; incomeCapCurrency?: string | null;
  subjects?: string[] | null; gender?: string | null; regions?: string[] | null;
  /** External schemes only: countries where it can be used. null = not stated. */
  destinationCountries?: string[] | null;
  eligibilityNotes?: string | null; sourceUrl: string; checkedOn: string;
}

/** null = unverified. Only `true` ever opens a route. */
export interface AidPolicy {
  needBlindInternational: boolean | null;
  meetsFullNeedInternational: boolean | null;
  meetsFullNeedDomestic: boolean | null;
  sourceUrl?: string | null;
  checkedOn?: string | null;
}

/**
 * When an exam applies, as the official page states it. Every condition must hold
 * for the exam to be required; an unknown answer (no IB on record, no citizenship)
 * counts as "applies", so a required exam is never silently waived.
 */
export interface ExamCondition { curriculum?: string[]; ibBelow?: number; citizenships?: string[]; citizenshipsNot?: string[] }
export interface EntranceExam { exam: string; requiredFor: string; sourceUrl: string; evidence?: string; checkedOn?: string; appliesIf?: ExamCondition | null }

/** Whether a verified entrance exam applies to this student (Stage 17 Phase 2). */
export function examApplies(e: EntranceExam, s: { ibPredicted: number | null; citizenships?: string[] | null; curriculum?: string | null }): boolean {
  const c = e.appliesIf;
  if (!c) return true;
  const cits = known(s.citizenships);
  if (c.curriculum?.length && s.curriculum && !c.curriculum.some((x) => norm(x) === norm(s.curriculum!))) return false;
  if (c.ibBelow != null && s.ibPredicted != null && s.ibPredicted >= c.ibBelow) return false;
  if (c.citizenships?.length && cits.length && !cits.some((x) => has(c.citizenships, x))) return false;
  if (c.citizenshipsNot?.length && cits.some((x) => has(c.citizenshipsNot, x))) return false;
  return true;
}

// ---- What the engine returns -----------------------------------------------

export type FundingRouteKind = "scholarship" | "domestic_full_need" | "international_full_need" | "low_public_tuition";
export interface FundingRoute {
  kind: FundingRouteKind;
  /** What the route is, e.g. the scholarship's name. */
  route: string;
  /** Each criterion that passed, in words. Shown as "Qualifies because…". */
  qualifiesBecause: string[];
  sourceUrl: string | null;
  scholarshipId?: string; amountText?: string | null; deadline?: string | null; deadlineText?: string | null;
}
/** The flat shape Phase 2 and the eval read: one line per route. */
export interface FundingNote { university: string; universityId: string; route: string; kind: FundingRouteKind; qualifiesBecause: string; sourceUrl: string | null }

export type FundingQuestionKey = "citizenship" | "family_income" | "residency";
export const FUNDING_QUESTIONS: Record<FundingQuestionKey, string> = {
  citizenship: "Which citizenships do you hold? For example, do you hold a US or UK passport or a green card?",
  family_income: "Roughly what is your family's yearly income, and what can your family afford each year? You can choose not to say.",
  residency: "Which country do you live in at the moment?",
};
export interface FundingQuestion { key: FundingQuestionKey; text: string }
export const fundingQuestion = (key: FundingQuestionKey): FundingQuestion => ({ key, text: FUNDING_QUESTIONS[key] });

// ---- The student, as eligibility sees it ------------------------------------

export interface EligibilityFacts {
  ibPredicted: number | null;
  sat?: number | null;
  /** Empty or missing = unknown. */
  citizenships?: string[] | null;
  residency?: string | null;
  familyIncomeBand?: IncomeBand | null;
  /** Not collected in Stage 17. A gender-restricted scheme is never attached while unknown. */
  gender?: string | null;
  majors: string[];
}

const norm = (s: string) => s.trim().toLowerCase();
const has = (list: readonly string[] | null | undefined, v: string) => (list ?? []).some((x) => norm(x) === norm(v));
const known = (c?: string[] | null) => (c ?? []).filter((x) => x.trim());
const listText = (xs: string[]) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

// Broad regions a scheme may name, by residency country. Unlisted names are never guessed.
const REGION_OF: Record<string, string[]> = {
  India: ["South Asia", "Asia"], Pakistan: ["South Asia", "Asia"], Bangladesh: ["South Asia", "Asia"], "Sri Lanka": ["South Asia", "Asia"], Nepal: ["South Asia", "Asia"],
  Singapore: ["South-East Asia", "Southeast Asia", "Asia"], Malaysia: ["South-East Asia", "Southeast Asia", "Asia"], China: ["East Asia", "Asia"], "Hong Kong": ["East Asia", "Asia"], Japan: ["East Asia", "Asia"],
  "United Arab Emirates": ["Middle East", "Gulf", "Asia"], "Saudi Arabia": ["Middle East", "Gulf", "Asia"], Qatar: ["Middle East", "Gulf", "Asia"],
  "United Kingdom": ["Europe"], Netherlands: ["Europe", "European Union"], Germany: ["Europe", "European Union"], France: ["Europe", "European Union"], Switzerland: ["Europe"],
  "United States": ["North America", "Americas"], Canada: ["North America", "Americas"], Kenya: ["Africa", "Sub-Saharan Africa"], Nigeria: ["Africa", "Sub-Saharan Africa"],
};

export interface SchemeCheck {
  ok: boolean;
  because: string[];
  /** Criteria that rule the student out. */
  failed: string[];
  /** Unknown answers that block the route and are worth asking about. */
  ask: FundingQuestionKey[];
  /** Unknowns we never ask about (gender, missing scores): no route, no question. */
  unconfirmed: string[];
}

/**
 * One scheme against one student. `ok` only when EVERY criterion passes.
 * Two minimums (IB and SAT) are read as alternatives for different curricula:
 * meeting either one passes, as scholarship pages usually state them side by side.
 */
export function checkScholarship(s: EligibilityFacts, x: Scholarship, opts: { today?: string } = {}): SchemeCheck {
  const because: string[] = []; const failed: string[] = []; const ask: FundingQuestionKey[] = []; const unconfirmed: string[] = [];
  const cits = known(s.citizenships);

  if (opts.today && x.deadline && x.deadline < opts.today) failed.push(`The deadline (${x.deadline}) has passed`);

  // Grades and tests.
  const ibMin = x.minIb ?? null; const satMin = x.minSat ?? null;
  if (ibMin !== null || satMin !== null) {
    const ibOk = ibMin !== null && s.ibPredicted !== null && s.ibPredicted >= ibMin;
    const satOk = satMin !== null && s.sat != null && s.sat >= satMin;
    if (ibOk) because.push(`Predicted IB ${s.ibPredicted} meets the minimum of ${ibMin}`);
    else if (satOk) because.push(`SAT ${s.sat} meets the minimum of ${satMin}`);
    else {
      const ibKnown = ibMin !== null && s.ibPredicted !== null; const satKnown = satMin !== null && s.sat != null;
      if (ibKnown || satKnown) failed.push([ibKnown ? `predicted IB ${s.ibPredicted} is below the minimum of ${ibMin}` : null, satKnown ? `SAT ${s.sat} is below the minimum of ${satMin}` : null].filter(Boolean).join("; "));
      else unconfirmed.push("No predicted IB or SAT on record to check against the minimum");
    }
  }

  // Citizenship: allowed list, then exclusions (a dual citizen is excluded if ANY citizenship is).
  const allowed = x.citizenshipsAllowed ?? null; const excluded = x.citizenshipsExcluded ?? [];
  if (allowed !== null || excluded.length) {
    if (!cits.length) ask.push("citizenship");
    else {
      const bad = cits.filter((c) => has(excluded, c));
      if (bad.length) failed.push(`Not open to ${listText(bad)} citizens`);
      else if (allowed !== null) {
        const hit = cits.filter((c) => has(allowed, c));
        if (hit.length) because.push(`Open to ${listText(hit)} ${hit.some((h) => (CITIZENSHIP_STATUSES as readonly string[]).includes(h)) ? "holders" : "citizens"}`);
        else failed.push(`Open only to ${listText(allowed)}`);
      } else because.push(`${listText(cits)} citizens are not excluded`);
    }
  }

  // Residency.
  if (x.residencyRequired) {
    if (!s.residency?.trim()) ask.push("residency");
    else if (has(x.residencyRequired, s.residency)) because.push(`Lives in ${s.residency}`);
    else failed.push(`Requires residence in ${listText(x.residencyRequired)}`);
  }

  // Income cap. The whole band must sit under the cap.
  if (x.incomeCap != null) {
    const cap = toUsd(x.incomeCap, x.incomeCapCurrency);
    const band = INCOME_BANDS.find((b) => b.value === s.familyIncomeBand);
    if (cap === null) unconfirmed.push("The income cap's currency could not be compared");
    else if (!band) ask.push("family_income");
    else if (band.value === "prefer_not_to_say") unconfirmed.push("Family income was not shared, and this scheme has an income cap");
    else if (band.maxUsd !== null && band.maxUsd <= cap) because.push(`Family income is under the scheme's cap of ${x.incomeCap.toLocaleString("en-GB")} ${x.incomeCapCurrency ?? ""}`.trim());
    else if (band.minUsd !== null && band.minUsd >= cap) failed.push("Family income is above the scheme's cap");
    else unconfirmed.push("The family income band straddles the scheme's cap, so a counsellor should check");
  }

  // Subject.
  if (x.subjects?.length) {
    const m = s.majors.length ? courseMatch(s.majors, x.subjects) : null;
    if (m === null) unconfirmed.push("No intended subject on record to check against the scheme's subjects");
    else if (m > 0) because.push(`Covers ${s.majors.join(" / ")}`);
    else failed.push(`Only for ${listText(x.subjects)}`);
  }

  // Gender: never asked for, never assumed.
  if (x.gender?.trim()) {
    if (!s.gender?.trim()) unconfirmed.push(`Restricted by gender (${x.gender})`);
    else if (norm(s.gender) === norm(x.gender)) because.push(`Open to ${x.gender} students`);
    else failed.push(`Only for ${x.gender} students`);
  }

  // Region: matched by residency country or a broad region it belongs to.
  if (x.regions?.length) {
    if (!s.residency?.trim()) ask.push("residency");
    else {
      const mine = [s.residency, ...(REGION_OF[s.residency] ?? [])];
      const hit = x.regions.find((r) => mine.some((m) => norm(m) === norm(r)));
      if (hit) because.push(`Lives in ${s.residency}, within ${hit}`);
      else if (x.regions.every((r) => Object.keys(REGION_OF).some((c) => norm(c) === norm(r)) || Object.values(REGION_OF).flat().some((g) => norm(g) === norm(r)))) failed.push(`Only for students from ${listText(x.regions)}`);
      else unconfirmed.push(`Restricted to ${listText(x.regions)}, which a counsellor should check`);
    }
  }

  if (!because.length && !failed.length && !ask.length && !unconfirmed.length) because.push("The official page sets no citizenship, income or grade restriction");
  if (x.kind !== "merit" && !because.some((b) => /income/i.test(b))) because.push(x.kind === "need" ? "Awarded on financial need" : "Awarded on merit and financial need");
  return { ok: !failed.length && !ask.length && !unconfirmed.length, because, failed, ask: [...new Set(ask)], unconfirmed };
}

// ---- Institutional routes ---------------------------------------------------

export interface FundingUniversity {
  id: string; name?: string; country: string;
  schoolType?: "public" | "private" | null;
  tuition: number | null; currency: string | null;
  aidPolicy?: AidPolicy | null;
  scholarships?: Scholarship[];
}

/** Treated as a home student for aid at a university in this country. */
export function isDomestic(citizenships: string[], country: string): boolean {
  if (has(citizenships, country)) return true;
  if (country === "United States" && has(citizenships, "US green card")) return true;
  if (country === "United Kingdom" && has(citizenships, "UK settled status")) return true;
  return false;
}

export const FUNDING_CONFIG = {
  /** At or below this (USD equivalent, international rate) a public university's tuition is itself a route. */
  lowPublicTuitionUsd: 10_000,
} as const;

export interface UniversityFunding {
  routes: FundingRoute[];
  questions: FundingQuestionKey[];
  /** Why a route that exists in the data was not attached. For counsellors, never a fact about the student. */
  notAttached: string[];
}

/**
 * Every route at one university, after eligibility. `plausible` is the engine's
 * academic check: aid follows admission, so a far reach academically never gets
 * a route (the reason is given in notAttached instead).
 */
export function universityFunding(s: EligibilityFacts, u: FundingUniversity, plausible: { ok: boolean; why?: string }, opts: { today?: string } = {}): UniversityFunding {
  const routes: FundingRoute[] = []; const questions = new Set<FundingQuestionKey>(); const notAttached: string[] = [];
  const cits = known(s.citizenships);
  const add = (r: FundingRoute) => { if (plausible.ok) routes.push(r); else notAttached.push(`${r.route}: ${plausible.why ?? "the academic match is too far a reach for this to be a realistic route"}`); };
  const aid = u.aidPolicy;

  if (aid) {
    const domesticPossible = u.country === "United States" && aid.meetsFullNeedDomestic === true;
    const intlPossible = aid.needBlindInternational === true && aid.meetsFullNeedInternational === true;
    if ((domesticPossible || intlPossible) && !cits.length) questions.add("citizenship");
    else if (cits.length) {
      const home = isDomestic(cits, u.country);
      if (domesticPossible && home) {
        const status = has(cits, "United States") ? "a US citizen" : "a US green card holder";
        add({ kind: "domestic_full_need", route: "Meets full demonstrated need for US citizens and permanent residents", qualifiesBecause: [`As ${status}, you apply as a domestic student`, "The university states it meets full demonstrated need for domestic students"], sourceUrl: aid.sourceUrl ?? null });
      } else if (intlPossible && !home) {
        add({ kind: "international_full_need", route: "Need-blind admission and full demonstrated need for international students", qualifiesBecause: [`As a ${listText(cits)} citizen you apply as an international student`, "Admission does not consider ability to pay, and the university states it meets full demonstrated need for international students"], sourceUrl: aid.sourceUrl ?? null });
      }
    }
  }

  if (u.schoolType === "public") {
    const usd = toUsd(u.tuition, u.currency);
    if (usd !== null && usd <= FUNDING_CONFIG.lowPublicTuitionUsd) {
      add({ kind: "low_public_tuition", route: "Low tuition at a public university", qualifiesBecause: [`Verified international tuition is ${u.tuition!.toLocaleString("en-GB")} ${u.currency} a year`], sourceUrl: null });
    }
  }

  for (const x of u.scholarships ?? []) {
    const c = checkScholarship(s, x, opts);
    if (c.ok) add({ kind: "scholarship", route: `${x.name} (${x.provider})`, qualifiesBecause: c.because, sourceUrl: x.sourceUrl, scholarshipId: x.id, amountText: x.amountText ?? null, deadline: x.deadline ?? null, deadlineText: x.deadlineText ?? null });
    else if (!c.failed.length && !c.unconfirmed.length) c.ask.forEach((q) => questions.add(q));
  }
  return { routes, questions: [...questions], notAttached };
}

/** External schemes (no university) with no stated destination: reported once, not per university. */
export function externalRoutes(s: EligibilityFacts, schemes: Scholarship[], opts: { today?: string } = {}): { routes: FundingRoute[]; questions: FundingQuestionKey[] } {
  const routes: FundingRoute[] = []; const questions = new Set<FundingQuestionKey>();
  for (const x of schemes) {
    if (x.universityId !== null || x.destinationCountries?.length) continue;
    const c = checkScholarship(s, x, opts);
    if (c.ok) routes.push({ kind: "scholarship", route: `${x.name} (${x.provider})`, qualifiesBecause: c.because, sourceUrl: x.sourceUrl, scholarshipId: x.id, amountText: x.amountText ?? null, deadline: x.deadline ?? null, deadlineText: x.deadlineText ?? null });
    else if (!c.failed.length && !c.unconfirmed.length) c.ask.forEach((q) => questions.add(q));
  }
  return { routes, questions: [...questions] };
}

/** University-tied schemes, plus external ones whose stated destinations include its country. */
export function schemesFor(u: { id: string; country: string }, all: Scholarship[]): Scholarship[] {
  return all.filter((x) => x.universityId === u.id || (x.universityId === null && (x.destinationCountries ?? []).some((c) => norm(c) === norm(u.country))));
}
