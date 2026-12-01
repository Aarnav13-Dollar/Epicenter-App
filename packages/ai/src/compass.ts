// Student Compass: deterministic interpretation of scores. Pure, no I/O, no
// model. Nothing here is a percentile, a norm or an IQ-style number: strengths
// are only ever relative to the student's own profile.
import { planPortrait, type PortraitSentence } from "./portrait";
import { entrepreneurial, lifeClause, type LifeKey, type UniversityLife } from "./university-life";
import { FIELDS, aboutField, bridges as isBridge, fieldForMajor, type Field, type ReasoningArea, type Riasec } from "./compass-fields";

export interface ScaleScore { raw: number; max: number; items: number }
export type Scores = Record<string, ScaleScore>;
export interface CompassInput {
  interests?: Scores; personality?: Scores; reasoning?: Scores;
  story?: { question: string; answer: string }[];
  major?: string | null; careerInterest?: string | null; subjects?: string[]; ibPredicted?: number | null;
  notes?: { visibility: string; text: string }[];
  achievements?: { title: string; level: string }[];
  life?: UniversityLife | null; lifeScores?: Scores;
}
export const RIASEC_LABEL: Record<Riasec, string> = {
  R: "hands-on and practical", I: "investigating and analysing", A: "creating and expressing",
  S: "helping and teaching", E: "leading and persuading", C: "organising and systems",
};
export const REASONING_LABEL: Record<ReasoningArea, string> = { verbal: "verbal", numerical: "number and letter patterns", matrix: "abstract patterns", spatial: "3D spatial" };
const ORDER: Riasec[] = ["R", "I", "A", "S", "E", "C"];
const ratio = (s?: ScaleScore) => (s && s.max ? s.raw / s.max : 0);

/** Letters strong enough to call a theme: chosen at all, and at least half as often as the top one. */
export const themes = (r: RiasecProfile): Riasec[] => {
  const letters = r.code.split("") as Riasec[];
  return r.flat ? [] : letters.filter((k) => r.scores[k] > 0 && r.scores[k] >= r.scores[letters[0]!] / 2);
};
export interface RiasecProfile { scores: Record<Riasec, number>; max: number; code: string; flat: boolean }
export function scoreRiasec(s: Scores): RiasecProfile {
  const scores = Object.fromEntries(ORDER.map((k) => [k, s[k]?.raw ?? 0])) as Record<Riasec, number>;
  const sorted = [...ORDER].sort((a, b) => scores[b] - scores[a] || ORDER.indexOf(a) - ORDER.indexOf(b));
  return { scores, max: Math.max(...ORDER.map((k) => s[k]?.max ?? 0)), code: sorted.slice(0, 3).join(""), flat: scores[sorted[0]!] - scores[sorted[5]!] <= 1 };
}

export type Trait = "extraversion" | "agreeableness" | "conscientiousness" | "emotional_stability" | "intellect";
export function scoreBigFive(s: Scores): Record<Trait, number> {
  return Object.fromEntries((["extraversion", "agreeableness", "conscientiousness", "emotional_stability", "intellect"] as Trait[])
    .map((t) => [t, s[t]?.raw ?? 0])) as Record<Trait, number>;
}

export interface ReasoningProfile { counts: Record<ReasoningArea, number>; max: number; strongest: ReasoningArea[] }
export function scoreReasoning(s: Scores): ReasoningProfile {
  const areas: ReasoningArea[] = ["verbal", "numerical", "matrix", "spatial"];
  const counts = Object.fromEntries(areas.map((a) => [a, s[a]?.raw ?? 0])) as Record<ReasoningArea, number>;
  const top = Math.max(...areas.map((a) => counts[a]));
  const low = Math.min(...areas.map((a) => counts[a]));
  // All equal (or nothing right) says nothing about relative strength.
  return { counts, max: Math.max(...areas.map((a) => s[a]?.max ?? 0)), strongest: top === low ? [] : areas.filter((a) => counts[a] === top) };
}

// Style lines compare a trait with the student's own midpoint (30 of 50).
// Emotional stability is never shown as a strength or weakness to anyone.
const STYLE: Record<Exclude<Trait, "emotional_stability">, [high: string, low: string]> = {
  extraversion: ["energised by talking ideas through with other people", "does good thinking quietly and alone before sharing"],
  agreeableness: ["notices how others feel and works well in a team", "comfortable being direct and disagreeing"],
  conscientiousness: ["plans ahead and follows through", "works flexibly and benefits from short, clear deadlines"],
  intellect: ["drawn to ideas, theory and open questions", "prefers concrete and practical tasks to theory"],
};

/** 0..1 agreement between a field and the measured profile. Weighted 3-2-1 by code position. */
export function fieldAffinity(field: Field, interests?: Scores, reasoning?: Scores): number | null {
  const parts: { v: number; w: number }[] = [];
  if (interests) parts.push({ w: 0.7, v: field.code.reduce((t, k, i) => t + ratio(interests[k]) * [3, 2, 1][i]!, 0) / 6 });
  if (reasoning && Object.keys(reasoning).length) parts.push({ w: 0.3, v: field.reasoning.reduce((t, a) => t + ratio(reasoning[a]), 0) / field.reasoning.length });
  if (!parts.length) return null;
  return parts.reduce((t, p) => t + p.v * p.w, 0) / parts.reduce((t, p) => t + p.w, 0);
}

export interface Evidence { id: string; text: string }
export interface Bridge { fieldId: string; name: string; courses: string; india: string; why: string; evidence: string[] }
export interface CompassFacts {
  evidence: Evidence[];
  riasec: RiasecProfile | null; traits: Record<Trait, number> | null; reasoning: ReasoningProfile | null;
  statedField: string | null; topFields: string[]; gap: { text: string; studentText: string; evidence: string[] } | null; bridges: Bridge[];
  style: { text: string; evidence: string[] }[];
  /** Absent on Compasses built before Stage 15. */
  portrait?: PortraitSentence[];
}

export const BRIDGE_GAP = 0.12;

export function computeCompass(input: CompassInput): CompassFacts {
  const ev: Evidence[] = [];
  const add = (id: string, text: string) => { ev.push({ id, text }); return id; };
  const riasec = input.interests ? scoreRiasec(input.interests) : null;
  const traits = input.personality ? scoreBigFive(input.personality) : null;
  const reasoning = input.reasoning ? scoreReasoning(input.reasoning) : null;

  if (riasec) for (const k of ORDER) add(`I-${k}`, `Interest in ${RIASEC_LABEL[k]}: ${riasec.scores[k]} of ${riasec.max} activities chosen`);
  if (reasoning) for (const a of Object.keys(reasoning.counts) as ReasoningArea[]) add(`R-${a}`, `Reasoning, ${REASONING_LABEL[a]}: ${reasoning.counts[a]} of ${reasoning.max} correct`);
  const style: CompassFacts["style"] = [];
  if (traits) for (const t of Object.keys(STYLE) as (keyof typeof STYLE)[]) {
    const v = traits[t];
    const line = v >= 36 ? STYLE[t][0] : v <= 24 ? STYLE[t][1] : null;
    if (line) { add(`T-${t}`, `Working style answers: ${line}`); style.push({ text: line, evidence: [`T-${t}`] }); }
  }
  (input.story ?? []).filter((s) => s.answer.trim()).forEach((s, i) => add(`S-${i + 1}`, `Asked "${s.question}", the student wrote: "${s.answer.trim()}"`));
  if (input.major?.trim()) add("P-major", `Stated intended major: ${input.major.trim()}`);
  if (input.careerInterest?.trim()) add("P-career", `Stated career interest: ${input.careerInterest.trim()}`);
  if (input.subjects?.length) add("P-subjects", `IB subjects: ${input.subjects.join(", ")}`);
  if (input.ibPredicted) add("P-ib", `IB prediction: ${input.ibPredicted}`);
  (input.achievements ?? []).slice(0, 8).forEach((a, i) => add(`A-${i + 1}`, `Achievement (${a.level}): ${a.title}`));
  (input.notes ?? []).forEach((n, i) => add(`${n.visibility === "private" ? "X" : "N"}-${i + 1}`, `Counsellor note: ${n.text}`));

  for (const k of Object.keys(input.life ?? {}) as LifeKey[]) { const c = lifeClause(k, input.life!); if (c) add(`L-${k}`, `University and life answer: they ${c.replace(/\byour\b/g, "their").replace(/\byou\b/g, "them")}`); }
  if (input.lifeScores?.initiative) add("O-initiative", `Initiative statements: ${input.lifeScores.initiative.raw} of ${input.lifeScores.initiative.max}`);
  if (input.lifeScores?.risk_taking) add("O-risk", `Risk-taking statements: ${input.lifeScores.risk_taking.raw} of ${input.lifeScores.risk_taking.max}`);

  const stated = fieldForMajor(input.major);
  const ranked = FIELDS.map((field) => ({ field, score: fieldAffinity(field, input.interests, input.reasoning) }))
    .filter((x): x is { field: Field; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score || a.field.id.localeCompare(b.field.id));
  const flat = !riasec || riasec.flat;
  const evFor = (fld: Field) => [
    ...(riasec ? fld.code.slice(0, 2).map((k) => `I-${k}`) : []),
    ...(reasoning ? fld.reasoning.filter((a) => reasoning.strongest.includes(a)).map((a) => `R-${a}`) : []),
  ];

  let gap: CompassFacts["gap"] = null;
  const bridges: Bridge[] = [];
  const statedScore = stated ? (ranked.find((r) => r.field.id === stated.id)?.score ?? null) : null;
  if (stated && riasec && !flat && ranked.length && statedScore !== null) {
    const differs = ranked[0]!.score - statedScore >= BRIDGE_GAP;
    if (differs) {
      const top = themes(riasec).slice(0, 2);
      gap = {
        text: `${stated.name} is the stated direction, while the strongest measured interests are ${top.map((k) => RIASEC_LABEL[k]).join(" and ")}${reasoning?.strongest.length ? `, with ${reasoning.strongest.map((a) => REASONING_LABEL[a]).join(" and ")} reasoning strongest` : ""}.`,
        studentText: `You named ${stated.name}. The activities you chose most were about ${top.map((k) => RIASEC_LABEL[k]).join(" and ")}. These fields connect the two.`,
        evidence: ["P-major", ...top.map((k) => `I-${k}`), ...(reasoning?.strongest ?? []).map((a) => `R-${a}`)],
      };
      const candidates = ranked.filter((r) => r.field.id !== stated.id && r.score > statedScore && isBridge(stated.id, r.field.id));
      for (const { field } of candidates.slice(0, 4)) {
        const drawn = field.code.slice(0, 2).filter((k) => themes(riasec).includes(k));
        bridges.push({
          fieldId: field.id, name: field.name, courses: field.courses, india: field.india, evidence: [...evFor(field), "P-major"],
          why: `It ${aboutField(field.id)}. It connects with ${stated.name}${drawn.length ? ` and draws on an interest in ${drawn.map((k) => RIASEC_LABEL[k]).join(" and ")} activities` : ""}.`,
        });
      }
      if (bridges.length < 2) { bridges.length = 0; }
    }
  }
  const ids = new Set(ev.map((e) => e.id));
  const portrait = planPortrait({
    themes: riasec ? themes(riasec) : [], traits, strongest: (reasoning?.strongest ?? []).map((a) => REASONING_LABEL[a]), story: (input.story ?? []).filter((s) => s.answer.trim()),
    life: input.life ?? null, orientation: entrepreneurial(input.life ?? null, input.lifeScores, input.interests),
    stated: stated ? { name: stated.name, about: aboutField(stated.id) } : null, statedId: stated?.id ?? null, major: input.major?.trim() || null,
    bridgeNames: bridges.map((b) => b.name), topFields: flat ? [] : ranked.slice(0, 4).map((r) => ({ id: r.field.id, name: r.field.name })),
    aligned: stated && riasec && !flat && statedScore !== null ? gap === null : null, has: (id) => ids.has(id),
  });
  return {
    evidence: ev, riasec, traits, reasoning, style, gap, bridges, portrait,
    statedField: stated?.id ?? null,
    topFields: flat ? [] : ranked.slice(0, 4).map((r) => r.field.id),
  };
}
