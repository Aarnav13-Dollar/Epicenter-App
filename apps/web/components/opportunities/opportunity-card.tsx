import type { ReactNode } from "react";
import { CalendarDays, Clock, ExternalLink, MapPin } from "lucide-react";
import { AiBadge, Card, StatusPill } from "@epicenter/ui";
import { deadlineLabel, fmtDate, indiaLabel, isSelfDirected, subjectLabel, typeLabel, verticalLabel, type Opportunity } from "@/lib/opportunity-view";

export function OpportunityCard({ o, children, review }: { o: Opportunity; children?: ReactNode; review?: boolean }) {
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary"><span className="font-semibold">{typeLabel(o.type)}</span><span aria-hidden>·</span><span>{verticalLabel(o.vertical)}</span>
        {o.discovered ? <AiBadge label="AI-generated" className="ml-auto" /> : null}</div>
      <h3 className="mt-2 text-lg font-bold leading-snug text-ink">{o.title}</h3>
      <p className="text-sm text-ink-secondary">{o.organiser}</p>
      <dl className="mt-3 flex flex-col gap-1.5 text-sm text-ink">
        <div className="flex items-center gap-2"><dt><CalendarDays className="size-4 text-ink-tertiary" aria-label="Deadline" /></dt><dd className={o.deadline ? "font-semibold" : ""}>{deadlineLabel(o)}</dd></div>
        <div className="flex items-center gap-2"><dt><Clock className="size-4 text-ink-tertiary" aria-label="Effort" /></dt><dd>About {o.effort_hours} hours · {o.cost_type === "free" ? "Free" : "Paid"} · Grades {o.grades.join(", ")}</dd></div>
        {isSelfDirected(o) ? null : <div className="flex items-center gap-2"><dt><MapPin className="size-4 text-ink-tertiary" aria-label="Eligibility" /></dt><dd>{indiaLabel(o.india_eligible)}</dd></div>}
      </dl>
      <div className="mt-3 flex flex-wrap gap-1.5">{o.pay_to_play ? <StatusPill status="overdue" label="Pay to play" /> : null}{o.status === "expired" ? <StatusPill status="neutral" label="Expired this cycle" /> : null}
        {o.ib_links.map((l) => <span key={l} className="rounded-pill border border-border-soft bg-surface-subtle px-2.5 py-1 text-[11px] font-bold text-ink-secondary">IB {l}</span>)}</div>
      {review ? <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">{([["Subjects", o.subjects.map(subjectLabel).join(", ")], ["Eligibility", o.eligibility_notes], ["Cost", o.cost_note], ["Why it matters", o.value_note]] as const).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-ink-secondary">{k}</dt><dd>{v}</dd></div>)}</dl>
        : <p className="mt-3 text-sm text-ink-secondary">{[o.value_note, o.eligibility_notes, o.cost_note].filter(Boolean).join(" ")}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4 text-sm">
        {o.source_url ? <a href={o.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-4">Official page<ExternalLink className="size-3.5" aria-hidden /></a> : null}
        <span className="text-xs text-ink-secondary">{!o.source_url ? (o.scope === "school" ? "From your school" : "Done on your own, no sign-up") : o.verified_at ? `Verified ${fmtDate(o.verified_at)}` : "Not verified yet"}</span>
      </div>
      {children ? <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-soft pt-3">{children}</div> : null}
    </Card>
  );
}
