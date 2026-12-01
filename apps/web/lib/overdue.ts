export interface OverdueTask { id: string; title: string; due_date: string; student_id: string; name: string }
export interface OverdueStudent { studentId: string; name: string; longest: number; items: { id: string; title: string; days: number }[] }
/** One row per student, longest overdue first. Calendar days, so it doesn't drift with the time of day. */
export function groupOverdue(tasks: OverdueTask[], today: string): OverdueStudent[] {
  const by = new Map<string, OverdueStudent>();
  for (const t of tasks) {
    const days = Math.round((Date.parse(today) - Date.parse(t.due_date)) / 86_400_000); if (days < 1) continue;
    const s = by.get(t.student_id) ?? { studentId: t.student_id, name: t.name, longest: 0, items: [] };
    s.items.push({ id: t.id, title: t.title, days }); s.longest = Math.max(s.longest, days); by.set(t.student_id, s);
  }
  for (const s of by.values()) s.items.sort((a, b) => b.days - a.days || a.title.localeCompare(b.title));
  return [...by.values()].sort((a, b) => b.longest - a.longest || a.name.localeCompare(b.name));
}
export const overdueLabel = (d: number) => `${d} day${d === 1 ? "" : "s"} overdue`;
