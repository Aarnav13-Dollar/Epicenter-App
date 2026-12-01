import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { overdueLabel, type OverdueStudent } from "@/lib/overdue";

/** One row per student. Opening it lists that student's items, each linking to the roadmap. */
export function OverdueCard({ students, visibleCount = 6 }: { students: OverdueStudent[]; visibleCount?: number }) {
  const shown = students.slice(0, visibleCount);
  return (
    <div role="region" aria-label="Overdue" className={`rounded-lg border p-5 shadow-glass ${students.length ? "border-overdue-border bg-overdue-bg" : "border-border-soft bg-surface-raised"}`}>
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-semibold text-ink">Overdue</h2><p className="text-xs text-ink-secondary">Longest first. Open a student to see each item.</p></div>
        <span className="shrink-0 rounded-pill border border-black/[0.06] bg-white/70 px-2.5 py-1 text-sm font-bold text-overdue-ink"><span className="sr-only">Students with overdue work: </span>{students.length}</span></div>
      {shown.length ? <ul className="mt-3 flex flex-col divide-y divide-black/[0.06]">{shown.map((s) => (
        <li key={s.studentId}><details className="group"><summary className="-mx-1 flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-1 py-2 text-sm hover:bg-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.name}</span><span className="shrink-0 text-xs text-ink-secondary">{overdueLabel(s.longest)}</span>
          <span className="grid min-w-6 shrink-0 place-items-center rounded-pill bg-white/80 px-1.5 py-0.5 text-xs font-bold text-overdue-ink"><span className="sr-only">Overdue items: </span>{s.items.length}</span><ChevronDown className="size-4 shrink-0 text-ink-tertiary transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
          <ul className="mb-2 flex flex-col gap-1 border-l-2 border-overdue-border pl-3">{s.items.map((i) => <li key={i.id}><Link href={`/counsellor/students/${s.studentId}/roadmap#task-${i.id}`} className="flex items-baseline justify-between gap-3 rounded-sm py-0.5 text-sm text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><span className="min-w-0">{i.title}</span><span className="shrink-0 text-xs text-ink-secondary">{overdueLabel(i.days)}</span></Link></li>)}</ul></details></li>))}</ul>
        : <p className="mt-3 text-sm text-ink-secondary">Nothing overdue.</p>}
      {students.length > shown.length ? <p className="mt-2 text-xs font-medium text-ink-secondary">+{students.length - shown.length} more</p> : null}
    </div>
  );
}
