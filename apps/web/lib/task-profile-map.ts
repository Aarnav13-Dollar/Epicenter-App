// Stage 16 B (item 5): which profile section a confirmed roadmap task becomes.
// Rules only, read top to bottom; the first match wins. Change behaviour here,
// nowhere else. A task that maps to null stays off the profile (admin and
// planning chores such as "Register for the SAT" or "Research three universities").

export type ActivityKind = "activity" | "research" | "service" | "work" | "leadership" | "competition" | "course" | "creative" | "sport" | "other";
export type TaskCategory = "academic" | "ec" | "essay" | "testing" | "documents_admin" | "other";

export interface TaskForProfile { title: string; category: string | null; vertical?: string | null }

/** Never a profile entry, whatever else the title says. Planning, admin and exam logistics. */
export const SKIP_RULES: RegExp[] = [
  /^\s*(research|look (up|into)|find|shortlist|compare|explore)\b.*\b(universit|college|majors?|courses|programmes?|programs?|options|schools)\b/i,
  /\b(register|sign up|book|pay|submit|upload|send|request|apply|fill (in|out)|complete the form)\b.*\b(sat|act|ielts|toefl|tmua|lnat|ucat|ucas|common ?app|application|form|transcript|passport|fee|deadline|recommendation|reference)\b/i,
  /\b(personal statement|common ?app essay|supplement(al)? essay|\bsop\b|statement of purpose|why (this|us) essay)\b/i,
];

/** Title patterns, in order. The first that matches names the section. */
export const TITLE_RULES: [RegExp, ActivityKind][] = [
  [/\b(write|writing|publish|submit)\b.*\bpaper\b|\bpaper on\b|\bresearch (paper|project|report|internship|assistant|essay)\b|\bdissertation\b|\bextended essay\b|\bindependent (study|research)\b|\blab report\b/i, "research"],
  [/\b(olympiad|competition|contest|hackathon|tournament|model un|\bmun\b|debat\w*|quiz bowl|challenge)\b/i, "competition"],
  [/\b(intern(ship)?|part-?time job|work experience|job shadow(ing)?|shadow(ing)? a)\b/i, "work"],
  [/\b(volunteer\w*|community service|\bcas\b|ngo|fund-?rais\w*|charity|outreach|government school|tutor\w*)\b/i, "service"],
  [/\b(captain|president|founded?|start(ed)? a (club|society|initiative)|head of|lead (a|one|the)\b|leadership)\b/i, "leadership"],
  [/\b(summer (school|programme|program)|mooc|coursera|edx|online course|certificate|certification|course in)\b/i, "course"],
  [/\b(art|music|portfolio|exhibition|film|poetry|theatre|theater|drama|design|photograph\w*|recital|orchestra|band|choir|dance)\b/i, "creative"],
  [/\b(sport|football|cricket|basketball|swim\w*|athletics|tennis|marathon|badminton|hockey)\b/i, "sport"],
];

/** When no title rule matches. Only extracurricular work becomes a plain activity. */
export const CATEGORY_FALLBACK: Record<TaskCategory, ActivityKind | null> = {
  ec: "activity", academic: null, essay: null, testing: null, documents_admin: null, other: null,
};

/** Profile Builder verticals (tasks accepted from the plan). */
export const VERTICAL_FALLBACK: Record<string, ActivityKind> = {
  community_impact: "service", super_curricular: "activity", co_curricular: "activity", extracurricular: "activity",
};

/** The section a confirmed task belongs in, or null when it stays off the profile. Pure and deterministic. */
export function profileKindForTask(t: TaskForProfile): ActivityKind | null {
  const title = t.title.trim();
  if (!title || SKIP_RULES.some((re) => re.test(title))) return null;
  for (const [re, kind] of TITLE_RULES) if (re.test(title)) return kind;
  if (t.vertical && VERTICAL_FALLBACK[t.vertical]) return VERTICAL_FALLBACK[t.vertical]!;
  return CATEGORY_FALLBACK[(t.category ?? "other") as TaskCategory] ?? null;
}
