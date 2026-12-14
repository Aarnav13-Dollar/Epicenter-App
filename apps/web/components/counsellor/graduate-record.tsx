import { Card, StatusPill, type PillStatus } from "@epicenter/ui";
import type { GraduateRecord, Outcome } from "@/lib/graduates";

// The graduate's story, read-only. Each section shows only when it has data, so
// the archive never renders an empty block.
const PILL: Record<Outcome, PillStatus> = { Accepted: "complete", Offer: "complete", Interview: "pending", Waitlist: "pending", Rejected: "neutral" };
const h2 = "mb-3 text-xl font-bold tracking-tight text-ink";

export function GraduateRecordView({ r }: { r: GraduateRecord }) {
  const apps = r.applications ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {r.ib ? <section aria-labelledby="g-ib"><h2 id="g-ib" className={h2}>IB Diploma</h2><Card>
        <p className="text-3xl font-bold tracking-tight text-ink">{r.ib.total}<span className="text-lg font-medium text-ink-secondary">/{r.ib.max}</span></p>
        <table className="mt-4 w-full text-sm"><caption className="sr-only">IB subjects and grades</caption><thead><tr className="text-left text-ink-secondary"><th className="pb-2 font-medium">Subject</th><th className="pb-2 font-medium">Level</th><th className="pb-2 text-right font-medium">Grade</th></tr></thead>
          <tbody className="divide-y divide-border-soft">{r.ib.subjects.map((s) => <tr key={s.subject}><td className="py-2 text-ink">{s.subject}</td><td className="py-2 text-ink-secondary">{s.level}</td><td className="py-2 text-right font-semibold text-ink">{s.grade}</td></tr>)}
            <tr><td className="py-2 text-ink">Core points{r.ib.core_note ? <span className="text-ink-secondary"> ({r.ib.core_note})</span> : null}</td><td /><td className="py-2 text-right font-semibold text-ink">{r.ib.core}</td></tr></tbody></table>
      </Card></section> : null}
      {apps.length ? <section aria-labelledby="g-apps"><h2 id="g-apps" className={h2}>Applications and outcomes</h2><Card className="p-0"><ul className="divide-y divide-border-soft">
        {apps.map((a) => <li key={a.university} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3"><div className="min-w-0"><p className="font-semibold text-ink">{a.university}</p>{a.programme || a.note ? <p className="text-sm text-ink-secondary">{[a.programme, a.note].filter(Boolean).join(" · ")}</p> : null}</div><StatusPill status={PILL[a.outcome]} label={a.outcome} /></li>)}
      </ul></Card></section> : null}
      {r.activities?.length || r.research?.length ? <section aria-labelledby="g-act"><h2 id="g-act" className={h2}>Activities{r.research?.length ? " and research" : ""}</h2><Card className="flex flex-col gap-5">
        {r.activities?.length ? <ul className="flex flex-col gap-3">{r.activities.map((a) => <li key={a.role + a.org}><p className="font-semibold text-ink">{[a.role, a.org].filter(Boolean).join(", ")}</p>{a.dates || a.detail ? <p className="text-sm text-ink-secondary">{[a.dates, a.detail].filter(Boolean).join(" · ")}</p> : null}</li>)}</ul> : null}
        {r.research?.length ? <div><h3 className="text-sm font-semibold text-ink">Research</h3><ul className="mt-2 flex flex-col gap-3">{r.research.map((x) => <li key={x.title}><p className="font-medium text-ink">{x.title}</p>{x.venue || x.detail ? <p className="text-sm text-ink-secondary">{[x.venue, x.detail].filter(Boolean).join(" · ")}</p> : null}</li>)}</ul></div> : null}
      </Card></section> : null}
      {r.milestones?.length ? <section aria-labelledby="g-ms"><h2 id="g-ms" className={h2}>Milestones</h2><Card><ol className="flex flex-col gap-3">
        {r.milestones.map((m) => <li key={m.when + m.what} className="grid grid-cols-[132px_minmax(0,1fr)] gap-3 text-sm"><span className="text-ink-secondary">{m.when}</span><span className="text-ink">{m.what}</span></li>)}
      </ol></Card></section> : null}
      {r.counsellor_note ? <section aria-labelledby="g-note"><h2 id="g-note" className={h2}>Counsellor note</h2><Card><p className="text-xs font-medium uppercase tracking-wide text-ink-secondary">Shared</p><p className="mt-2 leading-relaxed text-ink">{r.counsellor_note}</p></Card></section> : null}
      {r.what_worked ? <section aria-labelledby="g-ww"><h2 id="g-ww" className={h2}>What worked</h2><Card className="border-l-4 border-l-yellow"><p className="leading-relaxed text-ink">{r.what_worked}</p></Card></section> : null}
    </div>
  );
}
