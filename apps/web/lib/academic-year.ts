// Stage 16, item 7: pure helpers for the school-year rollover and the Journey view.

export interface RolloverPreview {
  dry_run: boolean;
  from: string;
  to: string;
  promote: { grade: number; count: number }[];
  leavers: { id: string; name: string }[];
  skipped: number;
  graduation_year: number;
  year_id?: string;
}

/** The year after "2026-27" is "2027-28", starting and ending a year later. */
export function nextYear(cur: { label: string; start_date: string; end_date: string }): { label: string; start: string; end: string } {
  const m = /^(20\d{2})-(\d{2})$/.exec(cur.label);
  if (!m) throw new Error(`Unexpected year label ${cur.label}`);
  const y = Number(m[1]) + 1;
  const shift = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
  return { label: `${y}-${String((y + 1) % 100).padStart(2, "0")}`, start: shift(cur.start_date), end: shift(cur.end_date) };
}

export function validateYearInput(label: string, start: string, end: string): string | null {
  const m = /^(20\d{2})-(\d{2})$/.exec(label);
  if (!m) return "Write the year as 2027-28.";
  if ((Number(m[1]) + 1) % 100 !== Number(m[2])) return "The two years must follow each other, as in 2027-28.";
  if (Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) return "Enter a start and an end date.";
  if (Date.parse(end) <= Date.parse(start)) return "The year must end after it starts.";
  return null;
}

/** One line per move, for the preview and the confirmation. */
export function describePreview(p: RolloverPreview): string[] {
  const lines = p.promote.map((g) => `${g.count} ${g.count === 1 ? "student moves" : "students move"} from Grade ${g.grade} to Grade ${g.grade + 1}`);
  if (p.leavers.length) lines.push(`${p.leavers.length} Grade 12 ${p.leavers.length === 1 ? "student graduates" : "students graduate"} and ${p.leavers.length === 1 ? "is" : "are"} added to the Graduates Archive (class of ${p.graduation_year})`);
  if (p.skipped) lines.push(`${p.skipped} ${p.skipped === 1 ? "student has" : "students have"} no grade for ${p.from} and won't move`);
  if (!lines.length) lines.push("No students are enrolled this year.");
  return lines;
}
export const totalMoving = (p: RolloverPreview) => p.promote.reduce((n, g) => n + g.count, 0) + p.leavers.length;

export interface JourneyYear {
  year_id: string; label: string; grade: number; section: string | null; status: "active" | "promoted" | "graduated" | "left";
  is_current: boolean; counsellor: string | null; start_date: string; end_date: string;
  milestones: { id: string; title: string; done: number; total: number }[];
  completed: { id: string; title: string; category: string; confirmed_at: string | null }[];
  activities: { id: string; title: string; role: string | null; kind: string }[];
  achievements: { id: string; title: string; level: string; achieved_on: string | null }[];
  grades: { subject: string; level: string | null; term: string; grade: string; source: string }[];
}

/** Grade 9 → 12, with a placeholder for each grade not yet reached or not recorded. */
export function journeyByGrade(years: JourneyYear[]): { grade: number; years: JourneyYear[] }[] {
  const lowest = Math.min(9, ...years.map((y) => y.grade));
  return Array.from({ length: 12 - lowest + 1 }, (_, i) => lowest + i).map((grade) => ({ grade, years: years.filter((y) => y.grade === grade) }));
}
