export interface Graduate { id: string; full_name: string; graduation_year: number; university: string | null; course: string | null; intended_path: string | null; anonymise: boolean; consent_given: boolean; consent_on: string | null; consent_note: string | null; brief_path: string | null; brief_url: string | null }
export const GRAD_COLUMNS = "id, full_name, graduation_year, university, course, intended_path, anonymise, consent_given, consent_on, consent_note, brief_path, brief_url";
/** Anonymised graduates keep their path and lose their name. */
export const displayName = (g: Pick<Graduate, "full_name" | "anonymise" | "graduation_year">) => (g.anonymise ? `Graduate, class of ${g.graduation_year}` : g.full_name);
/** Only an https PDF link is shown in the page; anything else opens in its own tab. */
export const canEmbed = (url: string | null) => Boolean(url && /^https:\/\/[^\s]+\.pdf(\?|#|$)/i.test(url));
