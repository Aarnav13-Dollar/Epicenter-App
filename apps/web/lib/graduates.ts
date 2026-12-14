export type Outcome = "Accepted" | "Offer" | "Interview" | "Waitlist" | "Rejected";
export interface GraduateRecord {
  ib?: { total: number; max: number; core: number; core_note?: string; subjects: { subject: string; level: "HL" | "SL"; grade: number }[] };
  applications?: { university: string; programme: string | null; outcome: Outcome; note?: string }[];
  activities?: { role: string; org: string | null; dates: string | null; detail: string | null }[];
  research?: { title: string; venue: string | null; detail: string | null }[];
  milestones?: { when: string; what: string }[];
  counsellor_note?: string; what_worked?: string;
}
export interface Graduate { id: string; full_name: string; graduation_year: number; university: string | null; course: string | null; intended_path: string | null; anonymise: boolean; consent_given: boolean; consent_on: string | null; consent_note: string | null; brief_path: string | null; brief_url: string | null; record: GraduateRecord }
export const GRAD_COLUMNS = "id, full_name, graduation_year, university, course, intended_path, anonymise, consent_given, consent_on, consent_note, brief_path, brief_url, record";
/** Anonymised graduates keep their path and lose their name. */
export const displayName = (g: Pick<Graduate, "full_name" | "anonymise" | "graduation_year">) => (g.anonymise ? `Graduate, class of ${g.graduation_year}` : g.full_name);
/** Only an https PDF link is shown in the page; anything else opens in its own tab. */
export const canEmbed = (url: string | null) => Boolean(url && /^https:\/\/[^\s]+\.pdf(\?|#|$)/i.test(url));
/** The download name for a stored brief: "Aarnav Agrawal Graduate Brief.pdf". */
export const briefFileName = (g: Pick<Graduate, "full_name" | "anonymise" | "graduation_year">) => `${displayName(g).replace(/[^\p{L}\p{N} ,.-]/gu, "")} Graduate Brief.pdf`;
