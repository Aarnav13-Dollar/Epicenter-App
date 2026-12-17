// Intent routing and help retrieval for Ask Epicenter. Rules only: which records
// to fetch is never a model's decision. Pure, so it is unit-tested directly.
import type { HelpArticle, Intent } from "./chat-types";

export const norm = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9'+&\s-]/g, " ").replace(/\s+/g, " ").trim();
const STOP = new Set("a an the i me my is are am do does did to of for in on at and or how what where when which who can could should would will with it this that you your about there any have has get".split(" "));
const words = (t: string) => norm(t).split(" ").filter((w) => w.length > 1 && !STOP.has(w));

export interface HelpHit { article: HelpArticle; score: number }
/** Best help article for a question. A keyword phrase counts more than a loose word. */
export function searchHelp(question: string, articles: HelpArticle[], kind?: HelpArticle["kind"]): HelpHit | null {
  const q = ` ${norm(question)} `;
  const qWords = new Set(words(question));
  let best: HelpHit | null = null;
  for (const article of articles) {
    if (kind && article.kind !== kind) continue;
    let score = 0;
    for (const k of article.keywords) {
      if (k.includes(" ") ? q.includes(` ${k} `) : qWords.has(k)) score += k.includes(" ") ? 4 : 2;
    }
    for (const w of words(article.title)) if (qWords.has(w)) score += 1;
    if (!best || score > best.score) best = { article, score };
  }
  return best && best.score >= 3 ? best : null;
}

/** A known university, matched by its name or a safe alias. */
export interface UniversityRef { id: string; name: string }
const ACRONYMS: Record<string, string[]> = {
  "University College London": ["UCL"], UCL: ["UCL", "University College London"],
  "London School of Economics and Political Science": ["LSE", "London School of Economics"],
  "Massachusetts Institute of Technology": ["MIT"], "New York University": ["NYU"],
  "University of California, Los Angeles": ["UCLA"], "University of California, Berkeley": ["UC Berkeley", "Berkeley"],
  "King's College London": ["KCL", "Kings College London"], "University of Southern California": ["USC"],
  "University of Chicago": ["UChicago"], "National University of Singapore": ["NUS"],
  "Nanyang Technological University, Singapore": ["NTU"], "The University of Hong Kong": ["HKU"],
  "University of British Columbia": ["UBC"], "Carnegie Mellon University": ["CMU", "Carnegie Mellon"],
  "University of Pennsylvania": ["UPenn"], "Imperial College London": ["Imperial"],
  "University of Oxford": ["Oxford"], "University of Cambridge": ["Cambridge"],
};
/** Aliases: the full name, the name without "The"/"University of", and known acronyms. */
export function aliasesFor(name: string): string[] {
  const out = new Set<string>([name]);
  const bare = name.replace(/^the\s+/i, "");
  out.add(bare);
  const m = /^University of (?:the )?([A-Z][\w'. ]+?)(?:,.*)?$/i.exec(bare) ?? /^([A-Z][\w'. ]+?) University(?:,.*)?$/i.exec(bare);
  if (m && m[1]!.length >= 4) out.add(m[1]!);
  for (const a of ACRONYMS[name] ?? []) out.add(a);
  return [...out];
}
export function matchUniversity(question: string, universities: UniversityRef[]): UniversityRef | null {
  const q = ` ${norm(question)} `;
  let best: { u: UniversityRef; len: number } | null = null;
  for (const u of universities) {
    for (const a of aliasesFor(u.name)) {
      const isAcronym = /^[A-Z]{2,5}$/.test(a) || /^U[A-Z]/.test(a);
      // Acronyms must appear in capitals in the original text ("ucl" alone is too loose).
      const hit = isAcronym ? new RegExp(`\\b${a}\\b`).test(question) : q.includes(` ${norm(a)} `);
      if (hit && (!best || a.length > best.len)) best = { u, len: a.length };
    }
  }
  return best?.u ?? null;
}
/** "University of Narnia", "Narnia University", "Narnia College": a named institution we may not hold. */
export function namedInstitution(question: string): string | null {
  const m = /\b((?:[Uu]niversity|[Cc]ollege|[Ii]nstitute)\s+of\s+(?:the\s+)?[A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)*|[A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)*\s+(?:University|College|Institute(?:\s+of\s+Technology)?))\b/.exec(question);
  return m ? m[1]!.trim() : null;
}

const PERSONAL = /\b(my|mine|me|i|i'm|i've|am i|do i|have i|should i)\b/;
const HOWTO = /\b(how (do|can|should|would) i|how to|where (do|can|is|are|will)|what does|what happens (when|if|after)|can i|is there a way|what is the .* (button|page|tab))\b/;
// "What does my profile say about me?", "what's on my shortlist": reading the
// student's own record, not asking how the app works, even though "what does" is in HOWTO.
const OWN_RECORD = /\b(what (does|do|did|will) my\b.*\b(say|says|show|shows|tell|list|have|has|contain|include|look like)\b|what('s| is) (in|on) my\b|about (me|myself)\b)/;

const DATA: [Intent, RegExp][] = [
  ["grades", /\b(grades?|marks?|predicted|predictions?|scores?|ib (total|points)|sat|act|ielts|toefl|gpa|results? in)\b/],
  ["deadlines", /\b(deadlines?|due|overdue|when is|when are|coming up|upcoming|this week|next week|this month)\b/],
  ["roadmap", /\b(roadmap|tasks?|to ?do|next steps?|what should i (do|work on)|what('s| is) next|milestones?|pending review)\b/],
  ["applications", /\b(applications?|offers?|requirements?|decisions?|interviews?|submitted|accepted|rejected)\b/],
  ["shortlist", /\b(shortlist|my list|college list|university list|my universities|my colleges|reach(es)?|targets?|safet(y|ies))\b/],
  ["compass", /\b(compass|assessment results?|my strengths|my interests|personality|what am i (good|suited))\b/],
  ["notes", /\b(notes?|counsellor (said|say|wrote|told)|meeting|what did (my )?counsellor)\b/],
  ["profile", /\b(profile|intended major|my major|subjects?|extracurriculars?|activities|hobbies|preferred countr(y|ies)|about (me|myself)|career|achievements?)\b/],
];
const OPPORTUNITY = /\b(opportunit(y|ies)|competitions?|olympiads?|summer (programs?|programmes?|schools?)|internships?|research programs?|programmes?|hackathons?|volunteer(ing)?|extracurricular ideas|things to do)\b/;
// A greeting, thanks or sign-off on its own, with a few friendly words around it
// ("hello there", "hey demis", "thanks so much", "good morning!"). Any real
// question word ("hi, what are my grades") falls outside the filler list.
const GREETING_CORE = String.raw`(hi|hii+|hello|helo|hey+|heya|hiya|howdy|yo|greetings|namaste|good (morning|afternoon|evening|day)|morning|evening|thanks|thank (you|u)|thx|ty|cheers|much appreciated|ok(ay)?|cool|great|nice|perfect|awesome|got it|bye|goodbye|see (you|ya)|how are (you|u)( doing)?|how's it going)`;
const GREETING_FILLER = String.raw`(there|again|demis|epicenter|everyone|all|so|very|much|a|lot|ton|you|u|for|the|help|that|this|was|is|helpful|helps|useful|buddy|friend|mate|today|then|and|oh|well|great|cool|ok|okay|thanks|thank|bye|how|how's|are|doing|it|going|what's|up)`;
const FUNDING = /\b(scholarships?|bursar(?:y|ies)|financial aid|need[- ]based aid|need[- ]blind|fee waivers?|grants? for (?:students|international)|funding (?:for|to) (?:study|university|college)|(?:can|could) i get (?:aid|funding|money)|merit aid|full ride|afford (?:to go|it|university|college))\b/;
const GREETING = new RegExp(String.raw`^(oh |well )?${GREETING_CORE}( ${GREETING_FILLER}){0,5}$`);

export interface Routed { intent: Intent; university?: UniversityRef; unknownInstitution?: string; help?: HelpHit }

/**
 * Order matters:
 * 1. "how do I…" questions about the app go to the help knowledge base.
 * 2. A university named in the question: its verified facts, or "not in our data".
 * 3. Personal data questions ("my deadlines", "what are my grades").
 * 4. Opportunities, then general application guides, then not found.
 */
export function routeIntent(question: string, opts: { universities: UniversityRef[]; articles: HelpArticle[] }): Routed {
  const q = norm(question);
  if (GREETING.test(q)) return { intent: "greeting" };
  const platformHelp = searchHelp(question, opts.articles, "platform");
  if (HOWTO.test(q) && !OWN_RECORD.test(q) && platformHelp && platformHelp.score >= 4) return { intent: "help", help: platformHelp };

  const university = matchUniversity(question, opts.universities);
  // Stage 17: scholarship and aid questions answer from the verified dataset,
  // eligibility first, for a named university or overall.
  if (FUNDING.test(q)) return university ? { intent: "funding", university } : { intent: "funding" };
  if (university) return { intent: "university", university };

  const named = namedInstitution(question);
  if (named) return { intent: "university", unknownInstitution: named };

  const personal = PERSONAL.test(q);
  if (personal) for (const [intent, re] of DATA) if (re.test(q)) return { intent };
  if (OPPORTUNITY.test(q)) return { intent: "opportunities" };
  if (platformHelp && platformHelp.score >= 4) return { intent: "help", help: platformHelp };
  const guide = searchHelp(question, opts.articles, "guide");
  if (guide) return { intent: "general", help: guide };
  if (platformHelp) return { intent: "help", help: platformHelp };
  // Data words without "my" ("deadlines?", "roadmap") still mean the student's own.
  for (const [intent, re] of DATA) if (re.test(q)) return { intent };
  return { intent: "unknown" };
}
