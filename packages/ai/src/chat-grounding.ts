// Grounding checks for Ask Epicenter. The model may only reword facts it was
// given; every number and every month it writes must already be in the records
// (or the templated answer built from them). Anything else and the templated
// answer is used instead. Pure.
import { isGhostwritingRequest, looksLikeEssay, looksWritten } from "./academic-integrity";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;
const NUMBER_RE = /\d+(?:[.,]\d+)*/g;

/** Numbers as written, without thousands separators or trailing ".0". */
export function numbersIn(text: string): string[] {
  return (text.match(NUMBER_RE) ?? []).map((n) => n.replace(/,(?=\d{3}\b)/g, "").replace(/\.0+$/, ""));
}
/** Months named in words, plus months inside ISO dates (2027-01-14 → jan). */
export function monthsIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.match(MONTH_RE) ?? []) out.add(m.slice(0, 3).toLowerCase());
  for (const m of text.matchAll(/\b\d{4}-(\d{2})-\d{2}\b/g)) { const i = Number(m[1]) - 1; if (MONTHS[i]) out.add(MONTHS[i]!); }
  return out;
}
/** Every number in an ISO date also counts as its parts (2027-01-14 → 2027, 1, 01, 14). */
function factNumbers(facts: string): Set<string> {
  const out = new Set(numbersIn(facts));
  for (const m of facts.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) for (const p of [m[1]!, m[2]!, m[3]!, String(Number(m[2])), String(Number(m[3]))]) out.add(p);
  return out;
}

export interface GroundingResult { ok: boolean; unsupported: string[] }
/** Is every number and month in `output` present in `facts`? */
export function checkGrounding(output: string, facts: string): GroundingResult {
  const nums = factNumbers(facts);
  const months = monthsIn(facts);
  const unsupported = [
    ...numbersIn(output).filter((n) => !nums.has(n)),
    ...[...monthsIn(output)].filter((m) => !months.has(m)),
  ];
  return { ok: unsupported.length === 0, unsupported };
}

/**
 * Should a model's wording be thrown away? True when it isn't grounded, or reads
 * like an essay or statement written for the student, or the question asked for one.
 */
export function rejectWording(question: string, output: string, facts: string): string | null {
  if (!output.trim()) return "empty";
  if (isGhostwritingRequest(question) || isGhostwritingRequest(output)) return "ghostwriting";
  if (looksLikeEssay(output)) return "essay";
  // A chat answer is addressed to the student ("you"); first-person prose is the work itself.
  const firstPerson = output.match(/\b(?:I|I'm|I've|my|me|myself)\b/g)?.length ?? 0;
  if (firstPerson >= 3 && looksWritten(output)) return "first-person";
  if (output.trim().split(/\s+/).length > 180) return "too long";
  const g = checkGrounding(output, facts);
  if (!g.ok) return `unsupported: ${g.unsupported.join(", ")}`;
  return null;
}
