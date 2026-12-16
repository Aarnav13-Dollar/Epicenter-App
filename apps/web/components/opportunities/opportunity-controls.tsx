"use client";

import { useEarlyText } from "@/lib/use-early-text";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Flag, Link2, Search, Sparkles, X } from "lucide-react";
import { Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { OPP_GRADES, OPP_SUBJECTS, OPP_TYPES, SCHOOL_ONLY, SELF_DIRECTED, deadlineLabel, subjectLabel, type Opportunity, type OppSubject, type OppType } from "@/lib/opportunity-view";
import { checkOpportunityLink, decideOpportunity, flagOpportunity, resolveFlag, runDiscovery, setHidden, type OppState } from "@/lib/actions/opportunities";
import { OpportunityCard } from "./opportunity-card";
import { OpportunityForm } from "./opportunity-form";

const field = "rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
/** Runs an action and stays busy until the refreshed page is showing. */
export function useAction() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [refreshing, start] = useTransition(); const router = useRouter();
  // State updates too late to stop the second click of a double click; a ref does not.
  const running = useRef(false);
  const run = async (fn: () => Promise<OppState>) => {
    if (running.current) return {};
    running.current = true; setBusy(true); setError(null);
    const r: OppState = await fn().catch(() => ({ error: "Something went wrong. Please try again." }));
    running.current = false; setBusy(false); if (r.error) setError(r.error); else start(() => router.refresh());
    return r;
  };
  return { busy: busy || refreshing, error, run };
}
export function ReviewControls({ o }: { o: Opportunity }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [link, setLink] = useState<string | null>(null); const [decided, setDecided] = useState<"approved" | "rejected" | null>(null); const running = useRef(false);
  const decide = async (status: "approved" | "rejected") => {
    if (running.current) return;
    running.current = true; setBusy(true); setError(null);
    const r: OppState = await decideOpportunity(o.id, status).catch(() => ({ error: "Something went wrong. Please try again." }));
    running.current = false; setBusy(false); if (r.error) setError(r.error); else setDecided(status);
  };
  if (decided) return <p role="status" className="inline-flex min-h-[34px] items-center gap-2 text-sm font-semibold text-ink">{decided === "approved" ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}{decided === "approved" ? "Approved. Students can now be matched with it." : "Rejected"}</p>;
  return (<>
    <Button size="sm" disabled={busy} onClick={() => void decide("approved")}><Check aria-hidden />{busy ? "Checking…" : "Approve"}<span className="sr-only"> {o.title}</span></Button>
    <OpportunityForm o={o} label="Edit" />
    <Button size="sm" variant="tertiary" onClick={async () => { setLink("Checking…"); const r = await checkOpportunityLink(o.id).catch(() => ({ status: "Couldn't check", ok: false })); setLink(r.status); }}><Link2 aria-hidden />Check link<span className="sr-only"> for {o.title}</span></Button>
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void decide("rejected")}><X aria-hidden />Reject<span className="sr-only"> {o.title}</span></Button>
    <span aria-live="polite" className="text-xs text-ink-secondary">{link}</span>{error ? <p role="alert" className="basis-full text-sm text-error-ink">{error}</p> : null}
  </>);
}
export function StaffControls({ o, hidden, flagged }: { o: Opportunity; hidden: boolean; flagged: boolean }) {
  const { busy, error, run } = useAction(); const [open, setOpen] = useState(false); const [reason, setReason] = useState("link_broken"); const [detail, setDetail] = useState("");
  return (<>
    <Button size="sm" variant="tertiary" disabled={busy} aria-pressed={hidden} onClick={() => run(() => setHidden(o.id, !hidden))}>{hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}{hidden ? "Show to our students" : "Hide from our students"}<span className="sr-only"> {o.title}</span></Button>
    {flagged ? <span className="text-xs text-ink-secondary">Flagged for review</span> : <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Flag aria-hidden />Flag<span className="sr-only"> {o.title}</span></Button>}
    {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>Flag this opportunity</DialogTitle><DialogDescription>This goes to Epicenter&rsquo;s review queue. Please don&rsquo;t include any student details.</DialogDescription></DialogHeader>
      <div className="flex flex-col gap-3"><label className="flex flex-col gap-1 text-sm font-medium">What&rsquo;s wrong?<select value={reason} onChange={(e) => setReason(e.target.value)} className={field}><option value="link_broken">The link doesn&rsquo;t work</option><option value="wrong_deadline">The deadline is wrong</option><option value="expired">It no longer runs</option><option value="not_eligible">Our students aren&rsquo;t eligible</option><option value="other">Something else</option></select></label>
        <label className="flex flex-col gap-1 text-sm font-medium">Details (optional)<textarea rows={2} maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} className={field} /></label></div>
      <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy} onClick={async () => { const r = await run(() => flagOpportunity(o.id, reason, detail)); if (!r.error) setOpen(false); }}>Send flag</Button></DialogFooter></DialogContent></Dialog>
  </>);
}
export function ResolveFlag({ id }: { id: string }) { const { busy, run } = useAction(); return <Button size="sm" variant="tertiary" disabled={busy} onClick={() => run(() => resolveFlag(id))}>Mark resolved</Button>; }

export function DiscoveryPanel() {
  const [subject, setSubject] = useState<OppSubject>("economics"); const [type, setType] = useState<OppType>("competition"); const [grade, setGrade] = useState<(typeof OPP_GRADES)[number]>(11); const [msg, setMsg] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  return (
    <Card className="p-5"><CardTitle>Find new opportunities</CardTitle><CardDescription>Searches the web and adds candidates to the queue. Searches use only the three choices below, never anything about a student.</CardDescription>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">Subject<select className={field} value={subject} onChange={(e) => setSubject(e.target.value as OppSubject)}>{Object.entries(OPP_SUBJECTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-sm font-medium">Type<select className={field} value={type} onChange={(e) => setType(e.target.value as OppType)}>{Object.entries(OPP_TYPES).filter(([v]) => !SCHOOL_ONLY.includes(v) && !SELF_DIRECTED.includes(v)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-sm font-medium">Grade<select className={field} value={grade} onChange={(e) => setGrade(Number(e.target.value) as typeof grade)}>{OPP_GRADES.map((g) => <option key={g}>{g}</option>)}</select></label>
        <Button disabled={busy} onClick={async () => { setMsg(null); const r = await run(() => runDiscovery({ subject, type, grade })); setMsg(r.message ?? null); }}><Sparkles aria-hidden />{busy ? "Searching official pages…" : "Search"}</Button>
      </div><p aria-live="polite" className="mt-3 text-sm text-ink-secondary">{msg}</p>{error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
    </Card>
  );
}
/** Search and filter over the approved list. mode "staff" adds hide and flag, "admin" adds edit. */
export function OpportunityBrowser({ items, mode, hidden = [], flagged = [] }: { items: Opportunity[]; mode: "staff" | "admin"; hidden?: string[]; flagged?: string[] }) {
  const [q, setQ] = useState(""); const early = useEarlyText<HTMLInputElement>(setQ); const [subject, setSubject] = useState(""); const [type, setType] = useState(""); const [when, setWhen] = useState(""); const [shown, setShown] = useState(24);
  const list = items.filter((o) => (!q || `${o.title} ${o.organiser}`.toLowerCase().includes(q.toLowerCase())) && (!subject || o.subjects.includes(subject)) && (!type || o.type === type) && (!when || (when === "dated" ? o.deadline : when === "any" ? o.self_paced : !o.deadline && !o.self_paced)))
    .sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || a.title.localeCompare(b.title));
  return (
    <section aria-label="Opportunities" className="flex flex-col gap-4">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_200px_180px_180px]">
        <label className="relative"><span className="sr-only">Search opportunities</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden /><input ref={early} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search opportunities" className={`${field} w-full pl-9`} /></label>
        <select aria-label="Subject" className={field} value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{Object.keys(OPP_SUBJECTS).map((s) => <option key={s} value={s}>{subjectLabel(s)}</option>)}</select>
        <select aria-label="Type" className={field} value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{Object.entries(OPP_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select aria-label="Timing" className={field} value={when} onChange={(e) => setWhen(e.target.value)}><option value="">Any timing</option><option value="dated">Has a deadline</option><option value="any">Start any time</option><option value="next">Next cycle</option></select>
      </div>
      <p className="text-sm text-ink-secondary" aria-live="polite">{list.length} {list.length === 1 ? "opportunity" : "opportunities"}</p>
      {list.length === 0 ? <Card><p className="text-sm text-ink-secondary">Nothing matches. Try clearing a filter.</p></Card> : null}
      <ul className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">{list.slice(0, shown).map((o) => <li key={o.id} data-deadline={deadlineLabel(o)}><OpportunityCard o={o}>{mode === "admin" ? <OpportunityForm o={o} label="Edit" /> : o.scope === "school" ? <OpportunityForm o={o} label="Edit" /> : <StaffControls o={o} hidden={hidden.includes(o.id)} flagged={flagged.includes(o.id)} />}</OpportunityCard></li>)}</ul>
      {list.length > shown ? <Button variant="tertiary" className="self-center" onClick={() => setShown((s) => s + 24)}>Show more</Button> : null}
    </section>
  );
}
