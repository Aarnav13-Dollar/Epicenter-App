// "Who you are" (Stage 15 A3): one narrative about the student, aimed at
// university and life choices. Pure. Each sentence is planned by rules from
// answers and scores and cites them; Gemini may smooth the wording, sentence by
// sentence, and never adds one. "told" is what the student said; "suggests" is
// what was measured. The two are never mixed in one sentence.
import type { Riasec } from "./compass-fields";
import { lifeClause, type LifeKey, type Orientation, type UniversityLife } from "./university-life";

export type PortraitPart = "core" | "place" | "learning" | "energy" | "venture" | "aim";
export interface PortraitSentence { id: string; part: PortraitPart; kind: "told" | "suggests"; text: string; evidence: string[]; ai: boolean }
export type PortraitVoice = { audience: "student" } | { audience: "counsellor" | "family"; name: string };

export interface PortraitInput {
  themes: Riasec[]; traits: Record<string, number> | null; strongest: string[]; story: { question: string; answer: string }[];
  life: UniversityLife | null; orientation: Orientation; stated: { name: string; about: string } | null; major: string | null;
  /** The curated bridges, when there are any: never a field that merely scores well. */
  bridgeNames: string[]; topFields: { id: string; name: string }[]; statedId: string | null; aligned: boolean | null;
  has: (evidenceId: string) => boolean;
}
const DOING: Record<Riasec, string> = { R: "making and fixing real things", I: "working out why things are the way they are", A: "creating and expressing ideas", S: "helping people learn and get on", E: "leading, persuading and getting things going", C: "bringing order to information and systems" };
const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const trait = (t: Record<string, number> | null, k: string): "high" | "low" | null => { const v = t?.[k]; return v === undefined ? null : v >= 36 ? "high" : v <= 24 ? "low" : null; };
/** First sentence of an answer, short enough to quote whole. Null if it can't be quoted word for word. */
export function quotable(answer: string): string | null {
  const first = answer.trim().match(/^[^.!?\n]{8,140}(?=[.!?\n]|$)/)?.[0]?.trim();
  return first && !/["“”—]/.test(first) ? first : null;
}

export function planPortrait(p: PortraitInput): PortraitSentence[] {
  const out: PortraitSentence[] = [];
  const add = (id: string, part: PortraitPart, kind: PortraitSentence["kind"], text: string, evidence: string[]) => {
    if (evidence.length && evidence.every(p.has)) out.push({ id, part, kind, text, evidence, ai: false });
  };
  const said = (keys: LifeKey[]) => keys.flatMap((k) => { const c = p.life && lifeClause(k, p.life); return c ? [{ k, c }] : []; });
  const tell = (id: string, part: PortraitPart, keys: LifeKey[], lead = "You told us you ", tail = "") => { const s = said(keys); if (s.length) add(id, part, "told", `${lead}${join(s.map((x) => x.c))}${tail}.`, s.map((x) => `L-${x.k}`)); };
  const ext = trait(p.traits, "extraversion"), int = trait(p.traits, "intellect"), con = trait(p.traits, "conscientiousness"), agr = trait(p.traits, "agreeableness");

  // Who you are, in terms of what you do.
  const top = p.themes.slice(0, 2);
  if (top.length) add("core", "core", "suggests", `Your answers suggest you are most yourself when you are ${join(top.map((k) => DOING[k]))}.`, top.map((k) => `I-${k}`));
  if (ext) add("people", "core", "suggests", ext === "high" ? "They also suggest you think out loud, and that ideas get better for you in conversation." : "They also suggest you do your best thinking quietly, and bring it to other people once it has taken shape.", ["T-extraversion"]);

  // What gives you energy, in your own words.
  const story = p.story[0]; const q = story ? quotable(story.answer) : null;
  if (q) add("energy", "energy", "told", `When we asked what you lose track of time doing, you told us: "${q}".`, ["S-1"]);
  const problem = p.story[1]; const q2 = problem ? quotable(problem.answer) : null;
  if (q2) add("problem", "energy", "told", `Asked for a problem you would love to solve, you told us: "${q2}".`, ["S-2"]);

  // Where you would thrive.
  tell("place", "place", ["setting", "size", "climate"]);
  tell("social", "place", ["social", "work"], "You also told us you ");
  const city = p.life?.setting === "big_city" || p.life?.size === "large" || p.life?.social === "societies";
  const quietPlace = p.life?.setting === "small_town" || p.life?.setting === "campus_town" || p.life?.size === "small" || p.life?.social === "close";
  if (ext && p.life) {
    if (ext === "high" && city) add("placefit", "place", "suggests", "Your answers suggest the same thing: being around people seems to give you energy, so a busy place with a lot going on fits.", ["T-extraversion"]);
    else if (ext === "low" && city) add("placefit", "place", "suggests", "Your answers suggest one thing to plan for: you recharge in quiet, so in a busy place, a calm corner to work in will matter.", ["T-extraversion"]);
    else if (ext === "high" && quietPlace) add("placefit", "place", "suggests", "Your answers suggest one thing to check: you gain energy from people, so look for a smaller place with an active community.", ["T-extraversion"]);
    else if (ext === "low" && quietPlace) add("placefit", "place", "suggests", "Your answers suggest the same thing: a calmer place gives your kind of thinking room.", ["T-extraversion"]);
  }

  // How you learn.
  tell("learning", "learning", ["teaching", "breadth"]);
  if (int) add("mind", "learning", "suggests", int === "high" ? `Your answers suggest theory and open questions hold you${con === "high" ? ", and that you follow them through to the end" : con === "low" ? ", and that short, clear deadlines help you land them" : ""}.` : `Your answers suggest you learn best from concrete problems, with the theory following${con === "high" ? ", and that you see work through to the end" : ""}.`, ["T-intellect", ...(con ? ["T-conscientiousness"] : [])]);
  else if (con) add("mind", "learning", "suggests", con === "high" ? "Your answers suggest you plan ahead and follow through, which suits courses that leave you to organise your own time." : "Your answers suggest you work flexibly, so courses with regular, clear deadlines will help.", ["T-conscientiousness"]);
  if (p.strongest.length) add("reason", "learning", "suggests", `Of the kinds of reasoning you tried, your answers suggest ${join(p.strongest)} ${p.strongest.length > 1 ? "come" : "comes"} most naturally.`, p.strongest.map((s) => `R-${REASON_ID[s] ?? s}`));
  if (agr === "high" && p.life?.teaching === "discussion") add("group", "learning", "suggests", "Your answers suggest you notice how others are doing, which is much of what makes a small seminar work.", ["T-agreeableness"]);

  // Entrepreneurial streak.
  tell("venture", "venture", ["venture"]);
  const o = p.orientation; const m = o.signals.filter((s) => s !== "L-venture");
  if (m.length) {
    const why = [m.includes("O-initiative") ? "you start things without being pushed" : null, m.includes("O-risk") ? "you are comfortable with some risk" : null, m.includes("I-E") ? "leading and persuading appeals to you" : null].filter((x): x is string => Boolean(x));
    add("drive", "venture", "suggests", `Your answers suggest ${o.level === "strong" ? "a real entrepreneurial streak" : "the start of one"}: ${join(why)}.`, m);
  } else if (p.life?.venture && p.life.venture !== "no" && o.initiative !== null) add("drive", "venture", "suggests", "Your answers suggest you are more careful than bold about starting things, so a small first project would be a good test.", ["O-initiative"]);

  // Who you are against what you're aiming for.
  if (p.major) {
    add("aim", "aim", "told", `You told us you are aiming for ${p.major}.`, ["P-major"]);
    tell("where", "aim", ["region", "budget"], "For that, you ");
    const t = p.bridgeNames.slice(0, 2).map((f) => (/^AI\b/.test(f) ? f : f.toLowerCase()));
    if (p.aligned === true && p.stated && top.length) add("compare", "aim", "suggests", `Your answers suggest that fits who you are: it ${p.stated.about}, which is close to what you enjoy most.`, ["P-major", ...top.map((k) => `I-${k}`)]);
    else if (p.aligned === false && top.length && t.length) add("compare", "aim", "suggests", `Your answers suggest something worth holding beside it: what you enjoy most, ${join(top.map((k) => DOING[k]))}, also runs through ${join(t)}. Your plan stays yours; this is a reason to look closely at how each course is taught.`, ["P-major", ...top.map((k) => `I-${k}`)]);
  }
  // In reading order, a second sentence of the same kind doesn't repeat its opening.
  for (const [parts] of PARTS) {
    const xs = parts.flatMap((q) => out.filter((s) => s.part === q));
    xs.forEach((s, i) => { if (i && xs[i - 1]!.kind === s.kind) s.text = s.text.replace(/^Your answers suggest (?!that fits|the same|one thing|something)/, "They also suggest ").replace(/^You told us you (?=learn|want to start|have already|might)/, "You also said you "); });
  }
  return out;
}
const REASON_ID: Record<string, string> = { verbal: "verbal", "number and letter patterns": "numerical", "abstract patterns": "matrix", "3D spatial": "spatial" };

/** The same sentences for someone else to read. Singular they, always. */
export function inVoice(s: PortraitSentence, v: PortraitVoice): string {
  if (v.audience === "student") return s.text;
  const quoted: string[] = [];
  const held = s.text.replace(/"[^"]*"/g, (q) => { quoted.push(q); return `"${quoted.length - 1}"`; });
  const t = held
    .replace(/^You also said you /, `${v.name} also said they `).replace(/^You (also )?told us you /, (_, a) => `${v.name} ${a ?? ""}told us they `).replace(/^You told us/, `${v.name} told us`).replace(/^Your answers suggest you /, `${v.name}'s answers suggest they `).replace(/^Your answers/, `${v.name}'s answers`)
    .replace(/^When we asked what you/, `When we asked what ${v.name}`).replace(/ you lose track/, " they lose track").replace(new RegExp(`asked what ${v.name} (they )?lose track`), `asked what they lose track`)
    .replace(/\b(knows?|around|holds?|helps?|for|to|give|gives|leaves?|help) you\b(?! (are|would|can|will|start|want))/g, "$1 them").replace(/\bleave you to\b/g, "leave them to")
    .replace(/\bmost yourself\b/g, "most themself").replace(/\byourself\b/g, "themself").replace(/\bstays yours\b/g, "stays theirs").replace(/\byours\b/g, "theirs")
    .replace(/\bYour\b/g, "Their").replace(/\byour\b/g, "their").replace(/\bYou\b/g, "They").replace(/\byou\b/g, "they");
  return t.replace(/"(\d+)"/g, (_, i) => quoted[Number(i)]!);
}
/** What a family may read: never the student's own story, word for word. */
export const forFamily = (xs: PortraitSentence[], name: string): PortraitSentence[] =>
  xs.filter((s) => !s.evidence.some((e) => e.startsWith("S-"))).map((s) => ({ ...s, text: inVoice(s, { audience: "family", name }), ai: false }));

export interface PortraitRewrite { id: string; text: string }
/** A rewrite must keep its sentence's label, so the reader always knows which it is. */
export const keepsLabel = (text: string, kind: PortraitSentence["kind"]) => (kind === "told" ? /\btold\b|\bsaid\b|\bare aiming\b|^For that\b/i.test(text) && !/\bsuggest/i.test(text) : /\bsuggest/i.test(text) && !/\btold us\b|\bsaid\b/i.test(text));
export const THIRD_PERSON: Record<string, string> = { "Who you are": "Who they are", "Where you'd thrive": "Where they'd thrive", "What you're aiming for": "What they're aiming for" };
export const PARTS: [PortraitPart[], string][] = [[["core", "energy"], "Who you are"], [["place", "learning"], "Where you'd thrive"], [["venture", "aim"], "What you're aiming for"]];
