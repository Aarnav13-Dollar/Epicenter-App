// Client-safe labels and formatting. Deadlines never appear without saying what they are.
import { OPP_SUBJECTS, OPP_TYPES, VERTICALS, nextExpected, type Opportunity } from "../../../packages/ai/src/opportunity-types";
export { OPP_SUBJECTS, OPP_TYPES, VERTICALS, OPP_GRADES, nextExpected, isDuplicate, normTitle, addDays, type Opportunity, type OppSubject, type OppType, type Vertical } from "../../../packages/ai/src/opportunity-types";

export const fmtDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
export function deadlineLabel(o: Pick<Opportunity, "deadline" | "last_deadline" | "self_paced" | "event_date" | "status">, today = todayIST()): string {
  if (o.deadline) return `Closes ${fmtDate(o.deadline)}`;
  if (o.self_paced) return "Start any time";
  const exp = nextExpected(o.last_deadline, today);
  if (exp) return `Next cycle expected around ${new Date(`${exp}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`;
  if (o.event_date) return `Takes place ${fmtDate(o.event_date)}. Entry date not published`;
  return "This cycle's date not published";
}
export const subjectLabel = (s: string) => OPP_SUBJECTS[s as keyof typeof OPP_SUBJECTS] ?? s;
export const typeLabel = (t: string) => OPP_TYPES[t as keyof typeof OPP_TYPES] ?? t;
export const verticalLabel = (v: string) => VERTICALS[v as keyof typeof VERTICALS] ?? v;
export const indiaLabel = (v: boolean | null) => (v === true ? "Open to students in India" : v === false ? "Not open to students in India" : "Check India eligibility");
