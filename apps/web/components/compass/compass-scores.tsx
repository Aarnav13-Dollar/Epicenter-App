import { Card, CardDescription, CardHeader, CardTitle } from "@epicenter/ui";
import type { AttemptResult } from "@/lib/attempt-review";

const THEME: [string, string][] = [["R", "Hands-on"], ["I", "Investigating"], ["A", "Creating"], ["S", "Helping"], ["E", "Leading"], ["C", "Organising"]];
const AREA: [string, string][] = [["verbal", "Verbal"], ["numerical", "Number and letter"], ["matrix", "Patterns"], ["spatial", "3D rotation"]];
/** Raw scores, compared only with the student's own other scores. Emotional stability never reaches this component. */
export function CompassScores({ results }: { results: Pick<AttemptResult, "assessment_key" | "scores">[] }) {
  const last = (key: string) => [...results].reverse().find((r) => r.assessment_key === key)?.scores;
  const i = last("interests"); const r = last("reasoning");
  if (!i && !r) return null;
  return <div className="grid items-start gap-4 md:grid-cols-2">
    {i ? <Card><CardHeader><CardTitle>Interest scores</CardTitle><CardDescription>Activities chosen out of {i.R?.max ?? 10}.</CardDescription></CardHeader><ul className="flex flex-col gap-2">{THEME.map(([k, l]) => <li key={k} className="grid grid-cols-[104px_1fr_24px] items-center gap-3 text-sm"><span className="text-ink-secondary">{l}</span><span className="h-2 overflow-hidden rounded-pill bg-surface-muted"><span className="block h-full rounded-pill bg-yellow" style={{ width: `${((i[k]?.raw ?? 0) / (i[k]?.max || 1)) * 100}%` }} /></span><span className="text-right font-semibold tabular-nums">{i[k]?.raw ?? 0}</span></li>)}</ul></Card> : null}
    {r ? <Card><CardHeader><CardTitle>Reasoning scores</CardTitle><CardDescription>Right answers in each area. Compare them only with each other.</CardDescription></CardHeader><dl className="grid grid-cols-2 gap-3">{AREA.map(([k, l]) => <div key={k} className="rounded-md bg-surface-subtle p-3"><dt className="text-xs text-ink-secondary">{l}</dt><dd className="text-lg font-bold text-ink">{r[k]?.raw ?? 0} of {r[k]?.max ?? 0}</dd></div>)}</dl></Card> : null}
  </div>;
}
