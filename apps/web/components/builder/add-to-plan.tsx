"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, cn } from "@epicenter/ui";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { OpportunityFilters } from "@/components/opportunities/opportunity-filters";
import { useToast } from "@/components/shared/toast";
import { overridePlan } from "@/lib/actions/profile-builder";
import { createCustomItem, type CustomState } from "@/lib/actions/custom-item";
import { deadlineLabel, filterOpportunities, NO_FILTER, OPP_SUBJECTS, typeLabel, VERTICALS, verticalLabel, type Opportunity } from "@/lib/opportunity-view";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
/** The same search students have, or an idea of the counsellor's own. */
export function AddToPlanDialog({ studentId, options, subject, studentName }: { studentId: string; options: Opportunity[]; subject: string; studentName: string }) {
  const [open, setOpen] = useState(false); const [tab, setTab] = useState<"search" | "custom">("search"); const [f, setF] = useState(NO_FILTER); const { busy, error, run } = useAction(); const toast = useToast();
  const list = filterOpportunities(options, f);
  const tabClass = (on: boolean) => cn("rounded-pill px-3.5 py-1.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow", on ? "bg-glass-heavy font-bold text-ink shadow-glass" : "text-ink-secondary hover:text-ink");
  return (<><Button size="sm" onClick={() => setOpen(true)}><Plus aria-hidden />Add to plan</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[88vh] w-[min(760px,calc(100vw-2rem))] overflow-auto bg-glass-heavy">
      <DialogHeader><DialogTitle>Add to {studentName}&rsquo;s plan</DialogTitle><DialogDescription>Choose from the database, or write something of your own.</DialogDescription></DialogHeader>
      <div role="tablist" aria-label="Where from" className="mb-4 flex gap-2"><button type="button" role="tab" aria-selected={tab === "search"} className={tabClass(tab === "search")} onClick={() => setTab("search")}>From the database</button><button type="button" role="tab" aria-selected={tab === "custom"} className={tabClass(tab === "custom")} onClick={() => setTab("custom")}>Custom item</button></div>
      {tab === "search" ? <>
        <OpportunityFilters f={f} onChange={setF} count={list.length} />
        <ul className="mt-2 flex flex-col divide-y divide-border-soft">{list.slice(0, 12).map((o) => <li key={o.id} className="flex items-center justify-between gap-3 py-2.5"><div className="min-w-0"><p className="text-sm font-semibold text-ink">{o.title}</p><p className="text-xs text-ink-secondary">{[o.organiser, typeLabel(o.type), verticalLabel(o.vertical), deadlineLabel(o)].join(" · ")}</p></div><Button size="sm" variant="tertiary" disabled={busy} onClick={async () => { const r = await run(() => overridePlan(studentId, `opp:${o.id}`, "add", true)); if (!r.error) { setOpen(false); toast({ text: <>Added to {studentName}&rsquo;s plan: <span className="font-semibold">{o.title}</span></> }); } }}>Add<span className="sr-only"> {o.title}</span></Button></li>)}</ul>
        {list.length > 12 ? <p className="mt-2 text-xs text-ink-secondary">Showing 12 of {list.length}. Search to narrow it down.</p> : null}{list.length ? null : <p className="mt-3 text-sm text-ink-secondary">Nothing matches. Try clearing a filter, or write a custom item.</p>}
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Close</Button></DialogFooter>
      </> : <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const r: CustomState = await run(() => createCustomItem(studentId, fd)); if (!r.error) { setOpen(false); toast({ text: <>Added to {studentName}&rsquo;s roadmap under <em className="font-semibold not-italic">{r.milestone}</em>{r.saved ? ", and saved to the school list" : ""}</>, href: `/counsellor/students/${studentId}/roadmap` }); } }} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">Title<input name="title" required maxLength={160} placeholder="Build a house from plastic bottles in a rural community" className={field} /></label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">Description<textarea name="description" rows={3} maxLength={2000} className={field} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Area<select name="vertical" defaultValue="community_impact" className={field}>{Object.entries(VERTICALS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Counts towards<select name="ib_link" defaultValue="" className={field}><option value="">No IB link</option><option value="CAS">CAS</option><option value="EE">Extended Essay</option><option value="IA">Internal Assessment</option><option value="TOK">TOK</option></select></label>
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Timeframe<select name="timeframe" defaultValue="" className={field}><option value="">This term, or by the deadline</option><option value="next_term">Next term</option><option value="summer">The summer</option></select></label>
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Deadline (optional)<input name="due_date" type="date" className={field} /></label>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-ink"><input type="checkbox" name="save_to_school" className="size-4 accent-yellow" />Save to our school&rsquo;s opportunity list</label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-1 text-sm font-medium text-ink">Subject, if saved<select name="subject" defaultValue={subject} className={field}>{Object.entries(OPP_SUBJECTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="flex flex-col gap-1 text-sm font-medium text-ink">Effort in hours, if saved<input name="effort_hours" type="number" min={1} max={1000} defaultValue={20} className={field} /></label></div>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter className="mt-0"><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add to roadmap"}</Button></DialogFooter>
      </form>}
    </DialogContent></Dialog></>);
}
