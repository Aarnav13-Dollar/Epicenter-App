// Shared, pure: vocabulary and date handling for the opportunities database.
export const OPP_SUBJECTS = { economics: "Economics", business: "Business", computer_science: "Computer Science", ai_engineering: "AI Engineering", engineering: "Engineering", political_science_sociology: "Political Science and Sociology", psychology: "Psychology", biology_medicine: "Biology and Medicine" } as const;
export type OppSubject = keyof typeof OPP_SUBJECTS;
export const OPP_TYPES = { competition: "Competition", olympiad: "Olympiad", research: "Research programme", summer_school: "Summer school", essay_contest: "Essay contest", course: "Online course", internship: "Internship", community_project: "Community project", publication: "Publication", event: "Event to attend", paper: "Write a paper", independent_project: "Independent project", reading_list: "Reading list", club: "School club" } as const;
/** No organiser and no sign-up: the student does these on their own. */
export const SELF_DIRECTED: readonly string[] = ["paper", "independent_project", "reading_list"];
/** Only a school offers these (its own clubs): never searched for on the web. */
export const SCHOOL_ONLY: readonly string[] = ["club"];
export type OppType = keyof typeof OPP_TYPES;
export const VERTICALS = { academic: "Academics", co_curricular: "Co-curriculars", super_curricular: "Super-curriculars", extracurricular: "Extracurriculars", community_impact: "Community impact" } as const;
export type Vertical = keyof typeof VERTICALS;
export const OPP_GRADES = [9, 10, 11, 12] as const;

export interface Opportunity {
  id: string; title: string; organiser: string; type: OppType; subjects: string[]; vertical: Vertical; grades: number[];
  india_eligible: boolean | null; eligibility_notes: string | null; cost_type: "free" | "paid"; cost_note: string | null; pay_to_play: boolean;
  effort_hours: number; format: "online" | "in_person" | "hybrid"; location: string | null; deadline: string | null; last_deadline: string | null; event_date: string | null;
  recurring: boolean; self_paced: boolean; registration_url: string | null; source_url: string | null; evidence: string[]; grounding_urls: string[]; ib_links: string[];
  value_note: string | null; status: "pending" | "approved" | "rejected" | "expired"; scope: "global" | "school"; school_id: string | null; discovered: boolean; verified_at: string | null;
}

export const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
/** Last cycle's date moved to its next occurrence. An expectation for planning, always labelled as one. */
export function nextExpected(lastDeadline: string | null, today: string): string | null {
  if (!lastDeadline) return null;
  let y = Number(today.slice(0, 4));
  const at = () => `${y}${lastDeadline.slice(4) === "-02-29" ? "-02-28" : lastDeadline.slice(4)}`;
  if (at() < today) y += 1;
  return at();
}
export const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "");
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** Same title, or the same page. Different pages on one host are different opportunities. */
export function isDuplicate(c: { title: string; source_url: string }, existing: { title: string; source_url: string | null }[]): boolean {
  const path = (u: string) => { try { return hostOf(u) + new URL(u).pathname.replace(/\/+$/, ""); } catch { return u; } };
  return existing.some((e) => normTitle(e.title) === normTitle(c.title) || (e.source_url !== null && path(e.source_url) === path(c.source_url)));
}
