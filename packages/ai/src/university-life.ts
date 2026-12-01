// What the student told us about the university life they want (Stage 15 A2).
// Pure, client-safe. Every line here is their own answer put into words.
export interface UniversityLife {
  setting?: "big_city" | "mid_city" | "small_town" | "campus_town" | "any"; size?: "large" | "small" | "any";
  region?: "india" | "asia" | "uk" | "europe" | "us" | "anywhere"; climate?: "warm" | "mild" | "cold" | "any";
  teaching?: "independent" | "discussion" | "mixed"; breadth?: "single" | "broad" | "unsure";
  budget?: "under_15k" | "under_30k" | "under_45k" | "flexible" | "unsure"; social?: "societies" | "close" | "sport" | "arts";
  venture?: "started" | "want" | "maybe" | "no"; work?: "internships" | "part_time" | "study_only";
}
export type LifeKey = keyof UniversityLife;
/** Second person, as a clause: "you want to live in a big city". Answers with no preference say nothing. */
const SAY: Partial<Record<LifeKey, Record<string, string>>> = {
  setting: { big_city: "want to live in a big city", mid_city: "want to live in a mid-size city", small_town: "want to live in a small town", campus_town: "want a campus town built around the university" },
  size: { large: "want a large university with lots going on", small: "want a small university where people know you" },
  region: { india: "want to stay in India", asia: "are looking elsewhere in Asia", uk: "are looking at the UK", europe: "are looking at Europe", us: "are looking at the US or Canada", anywhere: "are open to going anywhere" },
  climate: { warm: "would be happiest somewhere warm", mild: "would like a mild climate with seasons", cold: "don't mind cold winters" },
  teaching: { independent: "learn best from lectures and working things out on your own", discussion: "learn best in small classes and discussion", mixed: "learn best from a mix of lectures and discussion" },
  breadth: { single: "would rather study one subject in depth", broad: "would rather explore several subjects first" },
  budget: { under_15k: "need tuition under £15,000 a year", under_30k: "need tuition under £30,000 a year", under_45k: "need tuition under £45,000 a year" },
  social: { societies: "want lots of clubs and societies", close: "prefer a close circle and quieter evenings", sport: "want sport and the outdoors around you", arts: "want music, theatre and the arts around you" },
  venture: { started: "have already started something of your own", want: "want to start something of your own", maybe: "might start something of your own one day" },
  work: { internships: "want internships in your field while you study", part_time: "want a part-time job while you study", study_only: "would rather focus on studying than work alongside it" },
};
export const lifeClause = (k: LifeKey, l: UniversityLife): string | null => { const v = l[k]; return (v && SAY[k]?.[v]) || null; };
/** Short labels for the "What the student wants" pills. */
const PILL: Partial<Record<LifeKey, Record<string, string>>> = {
  setting: { big_city: "Big city", mid_city: "Mid-size city", small_town: "Small town", campus_town: "Campus town" }, size: { large: "Large university", small: "Small university" },
  region: { india: "India", asia: "Asia", uk: "UK", europe: "Europe", us: "US or Canada", anywhere: "Open to anywhere" }, climate: { warm: "Warm climate", mild: "Mild climate", cold: "Cold is fine" },
  teaching: { independent: "Lectures and independence", discussion: "Small classes", mixed: "Mix of teaching styles" }, breadth: { single: "Single-subject", broad: "Broad exploration" },
  budget: { under_15k: "Under £15k", under_30k: "Under £30k", under_45k: "Under £45k", flexible: "Flexible budget" }, social: { societies: "Clubs and societies", close: "Close-knit social life", sport: "Sport and outdoors", arts: "Arts scene" },
  venture: { started: "Already building something", want: "Wants to start something" }, work: { internships: "Internships", part_time: "Part-time work" },
};
export const lifePills = (l: UniversityLife): string[] => (Object.keys(PILL) as LifeKey[]).flatMap((k) => { const t = l[k] && PILL[k]![l[k]!]; return t ? [t] : []; });
const KEYS: LifeKey[] = ["setting", "size", "region", "climate", "teaching", "breadth", "budget", "social", "venture", "work"];
/** Rows from assessment_responses to a typed object. Anything unrecognised is dropped. */
export function toUniversityLife(rows: { section: string; value: string }[]): UniversityLife | null {
  const known: Record<string, string[]> = { ...Object.fromEntries(KEYS.map((k) => [k, Object.keys(SAY[k] ?? {})])) };
  for (const k of ["setting", "size", "climate"]) known[k]!.push("any");
  known.breadth!.push("unsure"); known.budget!.push("flexible", "unsure"); known.venture!.push("no");
  const out = Object.fromEntries(rows.filter((r) => known[r.section]?.includes(r.value)).map((r) => [r.section, r.value])) as UniversityLife;
  return Object.keys(out).length ? out : null;
}
export interface Orientation { initiative: number | null; riskTaking: number | null; enterprising: number | null; level: "strong" | "some" | "unclear"; signals: string[] }
/** Entrepreneurial orientation: two IPIP signals, the Enterprising interest score, and what they told us. Never a percentile. */
export function entrepreneurial(life: UniversityLife | null, scores?: Record<string, { raw: number; max: number }>, interests?: Record<string, { raw: number; max: number }>): Orientation {
  const ratio = (s?: { raw: number; max: number }) => (s && s.max ? s.raw / s.max : null);
  const initiative = ratio(scores?.initiative); const riskTaking = ratio(scores?.risk_taking); const enterprising = ratio(interests?.E);
  const signals = [
    ...(life?.venture === "started" || life?.venture === "want" ? ["L-venture"] : []),
    ...(initiative !== null && initiative >= 0.7 ? ["O-initiative"] : []), ...(riskTaking !== null && riskTaking >= 0.7 ? ["O-risk"] : []), ...(enterprising !== null && enterprising >= 0.6 ? ["I-E"] : []),
  ];
  return { initiative, riskTaking, enterprising, signals, level: signals.length >= 3 ? "strong" : signals.length >= 1 ? "some" : "unclear" };
}
