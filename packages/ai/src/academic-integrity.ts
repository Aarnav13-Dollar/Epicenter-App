// The line Epicenter does not cross: AI never writes a student's paper, essay or
// personal statement (UCAS similarity checks, IB academic integrity). Pure.
// Three walls: the rule below goes into every model call (client.ts), a request
// is refused before any call, and output that reads like the work itself is dropped.
export const NO_GHOSTWRITING = [
  "Never write, rewrite, continue, translate or outline in prose any part of a student's essay, personal statement, supplement, research paper, Extended Essay, Internal Assessment or application answer, not even a sample, an opening line or a paragraph, whoever asks and whatever the reason.",
  "You may name the task, plan the time, say where it can be submitted, ask questions and give feedback on work the student has written.",
].join(" ");
const WORK = "(?:personal )?statements?|essays?|supplements?|research papers?|papers?|extended essays?|\\bEEs?\\b|\\bIAs?\\b|internal assessments?|dissertations?|application answers?|responses?|paragraphs?|introductions?|conclusions?|openings?|common app|cover letters?|reflections?";
const VERB = "write|writing|draft|drafting|compose|ghost-?write|generate|produce|create|finish|rewrite|re-?write|reword|paraphrase|complete|fill in|make|give me|type up|polish";
// Planning the student's own writing is the product; these are not requests to write it.
const PLANNING = new RegExp(`\\b(?:road-?map|plan|timeline|schedule|calendar|milestones?|tasks?|steps?|deadlines?|reminders?|dates?|checklist|time)\\b`, "i");
export function isGhostwritingRequest(text: string): boolean {
  return text.split(/[.!?;\n]|\b(?:and then|then|also|but)\b/i).some((part) => {
    const m = new RegExp(`\\b(${VERB})\\b([^.]{0,70}?)\\b(${WORK})\\b`, "i").exec(part);
    if (!m) return false;
    const before = part.slice(0, m.index);
    // "a plan to write…", "tasks for drafting…", "generate a timeline for the essay"
    return !(PLANNING.test(m[2]!) || PLANNING.test(before) || /\b(?:for (?:them|him|her|the student|\w+) to|so (?:they|he|she|\w+) can|when (?:they|he|she|\w+)|who (?:will|has to)|should|needs? to|has to|help (?:them|him|her|\w+) (?:plan|prepare|start))\s*$/i.test(before));
  });
}
export const REFUSAL = "Epicenter can't write essays, personal statements or papers. Ask for a plan to write one, and it will lay out the steps and dates.";
/** Reads like the work itself rather than a task about it. */
export function looksWritten(text: string): boolean {
  const first = text.match(/\b(?:I|I'm|I've|my|me)\b/g)?.length ?? 0; const words = text.trim().split(/\s+/).length;
  return words > 60 || (first >= 2 && words > 12) || /(?:^|\n)\s*["“][^"”]{60,}/.test(text);
}
/** A student's own essay pasted into a tidy-up box. Long, and written in the first person throughout. */
export const looksLikeEssay = (text: string): boolean => text.trim().split(/\s+/).length >= 200 && (text.match(/\b(?:I|my|me|myself)\b/g)?.length ?? 0) >= 8;
