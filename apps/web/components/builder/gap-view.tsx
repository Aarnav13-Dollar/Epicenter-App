import { Card, CardDescription, CardHeader, CardTitle, StatusPill } from "@epicenter/ui";
import type { GapRow } from "@epicenter/ai";
import { verticalLabel } from "@/lib/opportunity-view";

const PILL = { strong: ["complete", "Strong"], developing: ["pending", "Developing"], gap: ["overdue", "Gap"] } as const;
// Five areas against what the intended course and targets expect. Status is
// carried by a label and icon as well as colour.
export function GapView({ gaps, student }: { gaps: GapRow[]; student?: boolean }) {
  return (
    <Card><CardHeader><CardTitle>{student ? "Where you are" : "Gap analysis"}</CardTitle><CardDescription>{student ? "Compared with what your course and target universities look for." : "Computed from the record, against the intended course and target universities."} The line marks what is expected.</CardDescription></CardHeader>
      <ul className="flex flex-col gap-5">{gaps.map((g) => (
        <li key={g.vertical}><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-ink">{verticalLabel(g.vertical)}</span><StatusPill status={PILL[g.status][0]} label={PILL[g.status][1]} /></div>
          <div className="relative mt-2" role="img" aria-label={`${verticalLabel(g.vertical)}: level ${g.level} of 3, expected ${g.expected}`}>
            <div className="grid grid-cols-3 gap-1">{[1, 2, 3].map((n) => <span key={n} className={`h-2.5 rounded-pill ${n <= g.level ? "bg-yellow" : "bg-surface-muted"}`} />)}</div>
            <span className="absolute -top-1 h-[18px] w-0.5 rounded bg-ink" style={{ left: `calc(${(g.expected / 3) * 100}% - 2px)` }} aria-hidden />
          </div>
          <p className="mt-2 text-sm text-ink-secondary">{g.reason}</p></li>
      ))}</ul></Card>
  );
}
