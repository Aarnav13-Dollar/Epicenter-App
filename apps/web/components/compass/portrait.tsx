import { AiBadge, Card, CardDescription, CardTitle, cn } from "@epicenter/ui";
import type { Evidence } from "@epicenter/ai";
import { PARTS, THIRD_PERSON, type PortraitSentence } from "../../../../packages/ai/src/portrait";

const SOURCE: Record<string, string> = { I: "Interests", R: "Reasoning", T: "Working style", S: "Your story", L: "University and life", O: "University and life", P: "Profile" };
// One narrative in three paragraphs. What was said carries the yellow marker
// and the words "told us"; what was measured is plain and says "suggest". The
// wording carries the difference as well as the colour.
export function Portrait({ sentences, evidence, title, sub, level = 2, third }: { sentences?: PortraitSentence[]; evidence?: Evidence[]; title: string; sub?: string; level?: 2 | 3; third?: boolean }) {
  if (!sentences?.length) return null;
  const cited = [...new Set(sentences.flatMap((s) => s.evidence))];
  const known = evidence ? cited.flatMap((id) => evidence.filter((e) => e.id === id)) : [];
  const H = level === 2 ? "h3" : "h4";
  return (
    <Card className="p-7" data-testid="portrait">
      <div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-xl">{title}</CardTitle>{sentences.some((s) => s.ai) ? <AiBadge label="AI-generated" /> : null}</div>
      {sub ? <CardDescription className="mt-1">{sub}</CardDescription> : null}
      <div className="mt-5 flex max-w-[68ch] flex-col gap-5">{PARTS.map(([parts, name]) => { const xs = parts.flatMap((p) => sentences.filter((s) => s.part === p)); return xs.length ? (
        <div key={name}><H className="text-sm font-semibold text-ink-secondary">{third ? THIRD_PERSON[name] : name}</H>
          <p className="mt-1.5 text-[17px] leading-[1.75] text-ink">{xs.map((s) => <span key={s.id}><span className={cn(s.kind === "told" && "bg-[linear-gradient(transparent_62%,#FFF0A8_62%)]")}>{s.text}</span> </span>)}</p></div>) : null; })}</div>
      <p className="mt-5 text-xs text-ink-secondary"><span className="bg-[linear-gradient(transparent_55%,#FFF0A8_55%)] font-semibold text-ink">Marked lines</span> are what was said directly. The rest is what the answers suggest, so treat it as a starting point for a conversation.</p>
      {known.length ? <details className="mt-3"><summary className="w-fit cursor-pointer text-sm text-ink-secondary underline underline-offset-4">Where this comes from</summary>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm text-ink-secondary sm:grid-cols-2">{known.map((e) => <li key={e.id}><span className="font-semibold text-ink">{SOURCE[e.id[0]!] ?? "Record"}:</span> {e.text}</li>)}</ul></details> : null}
    </Card>
  );
}
