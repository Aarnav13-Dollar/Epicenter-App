"use client";

import { useRef, useState } from "react";
import { ExternalLink, Plus, Upload } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill, cn } from "@epicenter/ui";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityFilters } from "@/components/opportunities/opportunity-filters";
import { useToast } from "@/components/shared/toast";
import { filterOpportunities, isSelfDirected, NO_FILTER, type Opportunity } from "@/lib/opportunity-view";
import { placeItem, type MilestoneRef } from "@/lib/roadmap-placement";
import { addToMyPlan } from "@/lib/actions/profile-builder";
import { trackOpportunity } from "@/lib/actions/tracking";

export type TrackStatus = "interested" | "registered" | "completed";
const STEPS: [TrackStatus, string][] = [["interested", "Interested"], ["registered", "Registered"], ["completed", "Completed"]];

export function TrackControl({ id, title, selfDirected, initial }: { id: string; title: string; selfDirected: boolean; initial: TrackStatus | null }) {
  const [status, setStatus] = useState(initial); const [error, setError] = useState<string | null>(null); const [asking, setAsking] = useState(false); const [busy, setBusy] = useState(false); const form = useRef<HTMLFormElement>(null);
  const save = async (next: TrackStatus | null, fd?: FormData) => {
    const before = status; setStatus(next); setError(null); setBusy(true);
    const r = await trackOpportunity(id, next, fd).catch(() => ({ error: "We couldn't save that. Please try again." }));
    setBusy(false); if (r.error) { setStatus(before); setError(r.error); return false; }
    return true;
  };
  return (<div className="w-full">
    <fieldset className="flex flex-wrap gap-1.5"><legend className="mb-1.5 text-xs text-ink-secondary">Where you are with it</legend>{STEPS.filter(([s]) => !(selfDirected && s === "registered")).map(([s, l]) => (
      <button key={s} type="button" disabled={busy} aria-pressed={status === s} onClick={() => (status === s ? void save(null) : s === "completed" ? setAsking(true) : void save(s))}
        className={cn("min-h-[34px] rounded-pill border px-3 text-xs transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow", status === s ? "border-yellow bg-[#FFF8D2] font-bold text-ink" : "border-border-strong bg-surface-raised text-ink-secondary hover:text-ink")}>{l}<span className="sr-only">: {title}</span></button>))}</fieldset>
    {error ? <p role="alert" className="mt-1 text-sm text-error-ink">{error}</p> : null}
    <Dialog open={asking} onOpenChange={setAsking}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>Mark as completed</DialogTitle><DialogDescription>{title}. If it is on your roadmap, your counsellor confirms it there.</DialogDescription></DialogHeader>
      <form ref={form} onSubmit={async (e) => { e.preventDefault(); if (await save("completed", new FormData(e.currentTarget))) setAsking(false); }} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">Evidence (optional, image or PDF)<input name="evidence" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="text-sm file:mr-3 file:rounded-md file:border file:border-border-strong file:bg-surface-muted file:px-3 file:py-1.5 file:text-sm file:font-semibold" /></label>
        <DialogFooter><Button type="button" variant="tertiary" onClick={() => setAsking(false)}>Cancel</Button><Button type="submit" disabled={busy}><Upload aria-hidden />{busy ? "Saving…" : "Mark completed"}</Button></DialogFooter></form></DialogContent></Dialog>
  </div>);
}
function BrowseCard({ o, added, grade, milestones, today, status }: { o: Opportunity; added: boolean; grade: number | null; milestones: MilestoneRef[]; today: string; status: TrackStatus | null }) {
  const [on, setOn] = useState(added); const running = useRef(false); const toast = useToast();
  const add = async () => {
    if (running.current) return; running.current = true;
    const where = placeItem(grade, o.deadline, o.vertical, milestones, today);
    setOn(true); toast({ text: <>Added to your roadmap under <em className="font-semibold not-italic">{where.title}</em></>, href: "/student/roadmap", cta: "View or move" });
    const r = await addToMyPlan(`opp:${o.id}`).catch(() => ({ error: "We couldn't add that just now. Please try again." }));
    running.current = false; if (r.error) { setOn(false); toast({ text: r.error, error: true }); }
  };
  return <OpportunityCard o={o}>
    <TrackControl id={o.id} title={o.title} selfDirected={isSelfDirected(o)} initial={status} />
    <div className="flex w-full flex-wrap items-center gap-3">{on ? <StatusPill status="pending" label="On your roadmap" /> : <Button size="sm" variant="tertiary" onClick={add}><Plus aria-hidden />Add to my plan<span className="sr-only">: {o.title}</span></Button>}
      {o.registration_url ? <a href={o.registration_url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4">Sign up on the official page<ExternalLink className="size-3.5" aria-hidden /></a> : null}</div>
  </OpportunityCard>;
}
export function BuilderBrowse({ items, added, grade, milestones, today, tracking }: { items: Opportunity[]; added: string[]; grade: number | null; milestones: MilestoneRef[]; today: string; tracking: Record<string, TrackStatus> }) {
  const [f, setF] = useState(NO_FILTER); const [shown, setShown] = useState(24); const [mine, setMine] = useState(false);
  const list = filterOpportunities(items, f, today).filter((o) => !mine || tracking[o.id]);
  return (
    <section aria-label="Browse opportunities" className="flex flex-col gap-4">
      <OpportunityFilters f={f} onChange={(x) => { setF(x); setShown(24); }} count={list.length} />
      <label className="inline-flex w-fit items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-yellow" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only the ones I&rsquo;m tracking</label>
      {list.length ? null : <Card><p className="text-sm text-ink-secondary">Nothing matches. Try clearing a filter.</p></Card>}
      <ul className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">{list.slice(0, shown).map((o) => <li key={o.id}><BrowseCard o={o} added={added.includes(`opp:${o.id}`)} grade={grade} milestones={milestones} today={today} status={tracking[o.id] ?? null} /></li>)}</ul>
      {list.length > shown ? <Button variant="tertiary" className="self-center" onClick={() => setShown((s) => s + 24)}>Show more</Button> : null}
    </section>
  );
}
