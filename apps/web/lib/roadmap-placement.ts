// Where a new item belongs on the roadmap. Pure and shared, so the toast can say
// the same thing the server is about to do.
import type { Vertical } from "./opportunity-view";

export interface MilestoneRef { id: string; title: string }
export interface Placement { title: string; milestoneId: string | null }
const WORDS: Record<string, RegExp> = { academic: /academic|subject|grades/i, co_curricular: /co-?curricular|clubs?/i, super_curricular: /super-?curricular|research|reading/i, extracurricular: /extra-?curricular|sport|arts/i, community_impact: /\bcas\b|community|service|volunteer/i };
const SEASONS = /\b(summer|autumn|spring|winter)\b/i;

/** "Summer before Grade 12" and so on. May to July is the summer between two grades. */
export function seasonTitle(grade: number | null, date: string | null, today: string): string {
  const g = grade ?? 11; const d = date && date >= today ? date : today;
  const year = (iso: string, from: number) => Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) >= from ? 0 : 1);
  const at = Math.min(12, Math.max(9, g + year(d, 8) - year(today, 6))); const m = Number(d.slice(5, 7));
  const raw = g + year(d, 8) - year(today, 6);
  if (m >= 5 && m <= 7) return raw >= 12 ? "Summer after Grade 12" : `Summer before Grade ${Math.max(9, raw + 1)}`;
  return `${m >= 8 ? "Autumn" : "Spring"} of Grade ${at}`;
}
export function placeItem(grade: number | null, date: string | null, vertical: Vertical | string | null, existing: MilestoneRef[], today: string): Placement {
  const title = seasonTitle(grade, date, today); const season = title.match(SEASONS)![0].toLowerCase(); const forGrade = title.match(/\d+/)![0];
  const scored = existing.map((m) => {
    if (m.title.toLowerCase() === title.toLowerCase()) return { m, s: 10 };
    const its = m.title.match(SEASONS)?.[0].toLowerCase(); const g = m.title.match(/grade (\d+)/i)?.[1];
    if ((its && its !== season) || (its && g && g !== forGrade)) return { m, s: 0 };
    return { m, s: (its === season ? 3 : 0) + (vertical && WORDS[vertical]?.test(m.title) ? 2 : 0) };
  }).sort((a, b) => b.s - a.s || a.m.title.localeCompare(b.m.title));
  const best = scored[0];
  return best && best.s >= 2 ? { title: best.m.title, milestoneId: best.m.id } : { title, milestoneId: null };
}
