"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, Clock, ExternalLink, Pin, Plus, RefreshCw, Trash2 } from "lucide-react";
import { AiBadge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill, buttonVariants } from "@epicenter/ui";
import type { PlanItem } from "@epicenter/ai";
import type { AcceptedTask, PlanView } from "@/lib/profile-builder";
import { fmtDate, typeLabel, verticalLabel } from "@/lib/opportunity-view";
import { addToMyPlan, overridePlan, refreshPlan } from "@/lib/actions/profile-builder";
import { TrackControl, type TrackStatus } from "@/components/builder/builder-browse";
import { useToast } from "@/components/shared/toast";
import { placeItem, type MilestoneRef } from "@/lib/roadmap-placement";
import { useAction } from "@/components/opportunities/opportunity-controls";

type Item = PlanItem & { why: string | null };
const HORIZONS = [["now", "Now", "This month"], ["next", "Next", "This term"], ["later", "Later", "Before you apply"]] as const;
const daysTo = (iso: string, today: string) => Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000);
function When({ i, today }: { i: Item; today: string }) {
  if (!i.date) return <span>{i.event ? `Takes place ${fmtDate(i.event)}. Entry date not published` : "This cycle's date not published"}</span>;
  if (i.dateKind === "deadline") { const d = daysTo(i.date, today); return <span className="font-semibold text-ink">Closes {fmtDate(i.date)} · {d === 0 ? "today" : d === 1 ? "tomorrow" : `${d} days`}</span>; }
  if (i.dateKind === "expected") return <span>Expected around {new Date(`${i.date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}. Date not confirmed</span>;
  return <span>Aim to finish by {fmtDate(i.date)}</span>;
}
export interface Placing { grade: number | null; milestones: MilestoneRef[]; tracking: Record<string, TrackStatus> }
export function PlanItemCard({ i, today, accepted, studentId, mode, placing }: { i: Item; today: string; accepted?: AcceptedTask; studentId: string; mode: "student" | "staff" | "view"; placing?: Placing }) {
  const { busy, error, run } = useAction();
  // Shown as added at once, and put back if the server refuses.
  const [added, setAdded] = useState(false);
  const toast = useToast();
  const add = async () => {
    setAdded(true);
    const where = placeItem(placing?.grade ?? null, i.date, i.vertical, placing?.milestones ?? [], today).title;
    toast({ text: <>Added to your roadmap under <em className="font-semibold not-italic">{where}</em></>, href: "/student/roadmap", cta: "View or move" });
    const r = await run(() => addToMyPlan(i.key)); if (r.error) { setAdded(false); toast({ text: r.error, error: true }); }
  };
  return (
    <Card className="flex flex-col p-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary"><span className="font-semibold">{verticalLabel(i.vertical)}</span><span aria-hidden>·</span><span>{i.kind === "action" ? "Your own work" : typeLabel(i.type)}</span>
        {i.pinned ? <span className="ml-auto inline-flex items-center gap-1 font-semibold text-ink"><Pin className="size-3" aria-hidden />{mode === "student" ? "Pinned by your counsellor" : "Pinned"}</span> : i.addedBy === "counsellor" ? <span className="ml-auto font-semibold text-ink">{mode === "student" ? "Added by your counsellor" : "Added by counsellor"}</span> : null}</div>
      <h4 className="mt-1.5 font-bold leading-snug text-ink">{i.title}</h4>
      <p className="mt-2 flex items-start gap-2 text-sm text-ink-secondary"><CalendarDays className="mt-0.5 size-4 shrink-0 text-ink-tertiary" aria-hidden /><When i={i} today={today} /></p>
      <p className="mt-1 flex items-center gap-2 text-sm text-ink-secondary"><Clock className="size-4 shrink-0 text-ink-tertiary" aria-hidden />About {i.hours} hours{i.kind === "opportunity" ? (i.paid ? " · Paid" : " · Free") : ""}</p>
      <div className="mt-3 border-t border-border-soft pt-3 text-sm text-ink">
        <div className="mb-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-ink-secondary">{mode === "student" ? "Why this, for you" : "Why this"}</span>{i.why ? <AiBadge label="AI-generated" /> : null}</div>
        {i.why ? <p>{i.why}</p> : <ul className="list-disc pl-4">{i.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      </div>
      {i.note ? <p className="mt-2 text-xs text-ink-secondary">{i.note}</p> : null}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {accepted ? <StatusPill status={accepted.status === "complete" ? "complete" : "pending"} label={accepted.status === "complete" ? "Done" : accepted.status === "pending_review" ? "Waiting for review" : mode === "student" ? "On your roadmap" : "On the roadmap"} />
          : added ? <StatusPill status="pending" label="On your roadmap" />
          : mode === "student" ? <Button size="sm" variant={i.horizon === "now" ? "primary" : "tertiary"} disabled={busy} onClick={add}><Plus aria-hidden />{busy ? "Adding…" : "Add to my plan"}<span className="sr-only">: {i.title}</span></Button> : null}
        {mode === "staff" ? <><Button size="sm" variant="tertiary" disabled={busy} aria-pressed={i.pinned} onClick={() => run(() => overridePlan(studentId, i.key, "pin", !i.pinned))}><Pin aria-hidden />{i.pinned ? "Unpin" : "Pin"}<span className="sr-only"> {i.title}</span></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => overridePlan(studentId, i.key, "remove", true))}><Trash2 aria-hidden />Remove<span className="sr-only"> {i.title}</span></Button></> : null}
        {i.source ? <a href={i.source} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4">Official page<ExternalLink className="size-3" aria-hidden /></a> : null}
      </div>
      {mode === "student" && i.opportunityId ? <div className="mt-3 border-t border-border-soft pt-3"><TrackControl id={i.opportunityId} title={i.title} selfDirected={!i.url} initial={placing?.tracking[i.opportunityId] ?? null} /></div> : null}
      {i.verifiedAt && i.url ? <p className="mt-2 text-xs text-ink-tertiary">Verified {fmtDate(i.verifiedAt)}</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}
    </Card>
  );
}
export function PlanBoard({ plan, accepted, studentId, mode, today, placing }: { placing?: Placing; plan: PlanView; accepted: AcceptedTask[]; studentId: string; mode: "student" | "staff" | "view"; today: string }) {
  return <div className="grid items-start gap-5 lg:grid-cols-3">{HORIZONS.map(([h, label, sub]) => { const items = plan.items.filter((i) => i.horizon === h); return (
    <section key={h} aria-label={label} className="flex flex-col gap-3"><div className="flex items-baseline gap-2"><h3 className="text-lg font-bold text-ink">{label}</h3><span className="text-sm text-ink-secondary">{h === "later" && mode !== "student" ? "Before applications" : sub}</span></div>
      {items.length ? items.map((i) => <PlanItemCard key={i.key} i={i} today={today} studentId={studentId} mode={mode} placing={placing} accepted={accepted.find((a) => a.plan_key === i.key)} />) : <Card className="p-5"><p className="text-sm text-ink-secondary">Nothing here right now.</p></Card>}</section>); })}</div>;
}
export function RefreshPlanButton({ studentId }: { studentId: string }) {
  const { busy, error, run } = useAction();
  return <div><Button size="sm" variant="tertiary" disabled={busy} onClick={() => run(() => refreshPlan(studentId))}><RefreshCw aria-hidden />{busy ? "Refreshing…" : "Refresh the plan"}</Button>{error ? <p role="alert" className="mt-1 text-sm text-error-ink">{error}</p> : null}</div>;
}
export function AddToPlanDialog({ studentId, options }: { studentId: string; options: { key: string; title: string; detail: string }[] }) {
  const [open, setOpen] = useState(false); const [q, setQ] = useState(""); const { busy, error, run } = useAction();
  const list = options.filter((o) => o.title.toLowerCase().includes(q.toLowerCase())).slice(0, 12);
  return (<><Button size="sm" onClick={() => setOpen(true)}><Plus aria-hidden />Add to plan</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85vh] overflow-auto bg-glass-heavy"><DialogHeader><DialogTitle>Add an opportunity</DialogTitle><DialogDescription>Only verified opportunities appear here. It goes into the student&rsquo;s plan straight away.</DialogDescription></DialogHeader>
      <label className="text-sm font-medium">Search<input autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="mt-1 w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-yellow" /></label>
      <ul className="mt-3 flex flex-col divide-y divide-border-soft">{list.map((o) => <li key={o.key} className="flex items-center justify-between gap-3 py-2"><div><p className="text-sm font-semibold text-ink">{o.title}</p><p className="text-xs text-ink-secondary">{o.detail}</p></div><Button size="sm" variant="tertiary" disabled={busy} onClick={async () => { const r = await run(() => overridePlan(studentId, o.key, "add", true)); if (!r.error) setOpen(false); }}>Add<span className="sr-only"> {o.title}</span></Button></li>)}</ul>
      {list.length ? null : <p className="mt-3 text-sm text-ink-secondary">Nothing matches.</p>}{error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
      <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Close</Button></DialogFooter></DialogContent></Dialog></>);
}
export function RestoreRemoved({ studentId, items }: { studentId: string; items: { key: string; title: string }[] }) {
  const { busy, run } = useAction();
  if (!items.length) return null;
  return <details className="text-sm text-ink-secondary"><summary className="w-fit cursor-pointer underline underline-offset-4">Removed from this plan ({items.length})</summary><ul className="mt-2 flex flex-col gap-1">{items.map((i) => <li key={i.key} className="flex items-center gap-3">{i.title}<Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => overridePlan(studentId, i.key, "remove", false))}>Restore<span className="sr-only"> {i.title}</span></Button></li>)}</ul></details>;
}
export function LockedBuilder() {
  return <Card className="mx-auto mt-10 flex max-w-xl flex-col items-center gap-3 py-12 text-center"><span className="grid size-14 place-items-center rounded-pill bg-[#FFF8D2]"><Check aria-hidden /></span><h2 className="text-2xl font-bold tracking-tight text-ink">Your plan starts with one test</h2><p className="max-w-md text-sm text-ink-secondary">The Profile Builder tells you what to do next, why, and by when. Take any one assessment and it opens straight away.</p><Link href="/student/assessments" className={buttonVariants()}>Take your first test</Link></Card>;
}
