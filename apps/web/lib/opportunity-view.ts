// Client-safe labels and formatting. Deadlines never appear without saying what they are.
import { OPP_SUBJECTS, OPP_TYPES, SELF_DIRECTED, VERTICALS, addDays, nextExpected, type Opportunity } from "../../../packages/ai/src/opportunity-types";
export { OPP_SUBJECTS, OPP_TYPES, VERTICALS, SELF_DIRECTED, SCHOOL_ONLY, OPP_GRADES, nextExpected, isDuplicate, normTitle, addDays, type Opportunity, type OppSubject, type OppType, type Vertical } from "../../../packages/ai/src/opportunity-types";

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

export const isSelfDirected = (o: Pick<Opportunity, "type">) => SELF_DIRECTED.includes(o.type);
export interface OppFilter { q: string; subject: string; type: string; vertical: string; within: string; cost: string; india: boolean; format: string }
export const NO_FILTER: OppFilter = { q: "", subject: "", type: "", vertical: "", within: "", cost: "", india: false, format: "" };
/** One search for students and counsellors. Null eligibility is never counted as yes, except for work with no organiser. */
export function filterOpportunities<T extends Opportunity>(items: T[], f: OppFilter, today = todayIST()): T[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = (o: T) => `${o.title} ${o.organiser} ${o.value_note ?? ""} ${typeLabel(o.type)} ${verticalLabel(o.vertical)} ${o.subjects.map(subjectLabel).join(" ")}`.toLowerCase();
  const due = (o: T) => o.deadline ?? (o.self_paced ? null : nextExpected(o.last_deadline, today));
  const inWindow = (o: T) => { if (!f.within) return true; if (f.within === "any") return o.self_paced; const d = due(o); return d !== null && d >= today && d <= addDays(today, Number(f.within)); };
  return items.filter((o) => (!words.length || words.every((w) => text(o).includes(w))) && (!f.subject || o.subjects.includes(f.subject)) && (!f.type || o.type === f.type) && (!f.vertical || o.vertical === f.vertical)
    && inWindow(o) && (!f.cost || o.cost_type === f.cost) && (!f.india || o.india_eligible === true || isSelfDirected(o)) && (!f.format || o.format === f.format || o.format === "hybrid"))
    .sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || a.title.localeCompare(b.title));
}
