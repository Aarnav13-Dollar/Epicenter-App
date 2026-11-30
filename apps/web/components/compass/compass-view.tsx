import { AiBadge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@epicenter/ui";
import type { Claim, CompassContent, CompassFacts, Evidence } from "@epicenter/ai";

// Each claim can be opened to see what it rests on (counsellor view only).
function Line({ c, evidence }: { c: Claim; evidence?: Evidence[] }) {
  const cited = evidence ? c.evidence.map((id) => evidence.find((e) => e.id === id)).filter((e): e is Evidence => Boolean(e)) : [];
  return (
    <li className="text-sm text-ink">
      {c.text}
      {cited.length ? <details className="mt-0.5"><summary className="w-fit cursor-pointer text-xs text-ink-secondary underline underline-offset-2">Based on</summary>
        <ul className="mt-1 border-l-2 border-border-soft pl-3 text-xs text-ink-secondary">{cited.map((e) => <li key={e.id}>{e.text}</li>)}</ul></details> : null}
    </li>
  );
}
function Block({ title, sub, claims, evidence }: { title: string; sub?: string; claims: Claim[]; evidence?: Evidence[] }) {
  if (!claims.length) return null;
  return <Card><CardHeader><div className="flex items-center justify-between gap-2"><CardTitle>{title}</CardTitle>{claims.some((c) => c.ai) ? <AiBadge label="AI-generated" /> : null}</div>{sub ? <CardDescription>{sub}</CardDescription> : null}</CardHeader>
    <CardContent><ul className="flex flex-col gap-2">{claims.map((c, i) => <Line key={i} c={c} evidence={evidence} />)}</ul></CardContent></Card>;
}
export function InterestBars({ facts }: { facts: CompassFacts }) {
  if (!facts.riasec) return null;
  const L: Record<string, string> = { R: "Hands-on", I: "Investigating", A: "Creating", S: "Helping", E: "Leading", C: "Organising" };
  return <Card><CardHeader><CardTitle>Interests</CardTitle><CardDescription>Activities chosen out of {facts.riasec.max}. Code {facts.riasec.code}.</CardDescription></CardHeader>
    <ul className="flex flex-col gap-2">{(["R", "I", "A", "S", "E", "C"] as const).map((k) => [k, facts.riasec!.scores[k]] as const).map(([k, v]) => <li key={k} className="grid grid-cols-[104px_1fr_24px] items-center gap-3 text-sm"><span className="text-ink-secondary">{L[k]}</span>
      <span className="h-2 overflow-hidden rounded-pill bg-surface-muted"><span className="block h-full rounded-pill bg-yellow" style={{ width: `${(v / facts.riasec!.max) * 100}%` }} /></span><span className="text-right font-semibold tabular-nums">{v}</span></li>)}</ul></Card>;
}
export function ReasoningCounts({ facts }: { facts: CompassFacts }) {
  if (!facts.reasoning) return null;
  const L: Record<string, string> = { verbal: "Verbal", numerical: "Number and letter", matrix: "Patterns", spatial: "3D rotation" };
  return <Card><CardHeader><CardTitle>Reasoning</CardTitle><CardDescription>Correct answers per area. Compare areas with each other only: there are no norms.</CardDescription></CardHeader>
    <dl className="grid grid-cols-2 gap-3">{Object.entries(facts.reasoning.counts).map(([k, v]) => <div key={k} className="rounded-md bg-surface-subtle p-3"><dt className="text-xs text-ink-secondary">{L[k]}</dt><dd className="text-lg font-bold text-ink">{v} of {facts.reasoning!.max}</dd></div>)}</dl></Card>;
}
export function CompassView({ content: c, evidence, forStudent }: { content: CompassContent; evidence?: Evidence[]; forStudent?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <Block title={forStudent ? "What stands out" : "Strengths"} claims={c.summary} evidence={evidence} />
      {c.gap || c.bridges.length ? (
        <Card className="border-t-4 border-t-yellow">
          <CardHeader><div className="flex items-center justify-between gap-2"><CardTitle>{forStudent ? "Worth exploring" : "Gaps and bridges"}</CardTitle>{c.gap?.ai || c.bridges.some((b) => b.claim.ai) ? <AiBadge label="AI-generated" /> : null}</div>
            <CardDescription>{forStudent ? "Fields that connect what you said you want with what you enjoyed and did well. Nothing here replaces your plan." : "Where the stated direction and the measured signals differ. For exploration, never redirection."}</CardDescription></CardHeader>
          {c.gap ? <ul className="mb-4"><Line c={c.gap} evidence={evidence} /></ul> : null}
          <ul className="grid gap-3 md:grid-cols-2">{c.bridges.map((b) => (
            <li key={b.fieldId} className="rounded-md border border-border-soft p-4"><h4 className="font-bold text-ink">{b.name}</h4>
              <ul className="mt-1"><Line c={b.claim} evidence={evidence} /></ul>
              <p className="mt-2 text-xs text-ink-secondary"><span className="font-semibold">Degrees:</span> {b.courses}</p><p className="text-xs text-ink-secondary"><span className="font-semibold">In India:</span> {b.india}</p></li>
          ))}</ul>
        </Card>
      ) : null}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Block title="Interest themes" claims={c.interests} evidence={evidence} /><Block title="Working style" claims={c.style} evidence={evidence} />
        <Block title="Reasoning strengths" sub={forStudent ? "Compared with your own other results." : "Relative to the student's other areas."} claims={c.reasoning} evidence={evidence} />
        <Block title="For your next meeting" sub="Suggested conversation starters." claims={c.starters} evidence={evidence} />
      </div>
    </div>
  );
}
