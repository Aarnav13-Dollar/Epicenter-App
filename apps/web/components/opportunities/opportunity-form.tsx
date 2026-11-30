"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { OPP_GRADES, OPP_SUBJECTS, OPP_TYPES, VERTICALS, type Opportunity } from "@/lib/opportunity-view";
import { saveOpportunity } from "@/lib/actions/opportunities";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const L = ({ label, children }: { label: string; children: ReactNode }) => <label className="flex flex-col gap-1 text-sm font-medium text-ink">{label}{children}</label>;
const Checks = ({ name, legend, options, on }: { name: string; legend: string; options: [string, string][]; on: string[] }) => (
  <fieldset><legend className="mb-1 text-sm font-medium text-ink">{legend}</legend><div className="flex flex-wrap gap-x-4 gap-y-1.5">{options.map(([v, l]) => <label key={v} className="inline-flex items-center gap-1.5 text-sm text-ink"><input type="checkbox" name={name} value={v} defaultChecked={on.includes(v)} className="size-4 accent-yellow" />{l}</label>)}</div></fieldset>
);
export function OpportunityForm({ o, label, variant = "tertiary" }: { o?: Opportunity; label: string; variant?: "primary" | "tertiary" }) {
  const [open, setOpen] = useState(false); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [refreshing, start] = useTransition(); const router = useRouter();
  const submit = async (fd: FormData) => {
    setBusy(true); setError(null);
    const r = await saveOpportunity(o?.id ?? null, fd).catch(() => ({ error: "We couldn't save that." }));
    setBusy(false); if (r.error) setError(r.error); else { setOpen(false); start(() => router.refresh()); }
  };
  return (<>
    <Button size="sm" variant={variant} onClick={() => setOpen(true)} disabled={refreshing}>{label}{o ? <span className="sr-only"> {o.title}</span> : null}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[88vh] w-[min(720px,calc(100vw-2rem))] overflow-auto bg-glass-heavy">
      <DialogHeader><DialogTitle>{o ? "Edit opportunity" : "Add an opportunity"}</DialogTitle><DialogDescription>Enter only what the official page says. Leave the deadline empty if this cycle&rsquo;s date isn&rsquo;t published.</DialogDescription></DialogHeader>
      <form onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <L label="Title"><input name="title" required defaultValue={o?.title} className={field} /></L><L label="Organiser"><input name="organiser" required defaultValue={o?.organiser} className={field} /></L>
          <L label="Type"><select name="type" defaultValue={o?.type ?? "competition"} className={field}>{Object.entries(OPP_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></L>
          <L label="Area it strengthens"><select name="vertical" defaultValue={o?.vertical ?? "super_curricular"} className={field}>{Object.entries(VERTICALS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></L>
          <L label="Official page"><input name="source_url" type="url" required placeholder="https://" defaultValue={o?.source_url} className={field} /></L><L label="Registration link"><input name="registration_url" type="url" required placeholder="https://" defaultValue={o?.registration_url} className={field} /></L>
          <L label="Deadline this cycle"><input name="deadline" type="date" defaultValue={o?.deadline ?? ""} className={field} /></L><L label="Effort (hours)"><input name="effort_hours" type="number" min={1} max={1000} required defaultValue={o?.effort_hours ?? 10} className={field} /></L>
          <L label="Open to students in India"><select name="india" defaultValue={o ? (o.india_eligible === true ? "yes" : o.india_eligible === false ? "no" : "unknown") : "unknown"} className={field}><option value="unknown">The page doesn&rsquo;t say</option><option value="yes">Yes</option><option value="no">No</option></select></L>
          <L label="Format"><select name="format" defaultValue={o?.format ?? "online"} className={field}><option value="online">Online</option><option value="in_person">In person</option><option value="hybrid">Hybrid</option></select></L>
          <L label="Cost"><select name="cost_type" defaultValue={o?.cost_type ?? "free"} className={field}><option value="free">Free</option><option value="paid">Paid</option></select></L><L label="Cost details"><input name="cost_note" defaultValue={o?.cost_note ?? ""} className={field} /></L>
        </div>
        <Checks name="subjects" legend="Subjects" options={Object.entries(OPP_SUBJECTS)} on={o?.subjects ?? []} />
        <Checks name="grades" legend="Grades" options={OPP_GRADES.map((g) => [String(g), String(g)])} on={(o?.grades ?? [11, 12]).map(String)} />
        <Checks name="ib_links" legend="IB links" options={["EE", "IA", "CAS", "TOK"].map((x) => [x, x])} on={o?.ib_links ?? []} />
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink">{([["self_paced", "Start any time", o?.self_paced], ["recurring", "Runs every year", o?.recurring ?? true], ["pay_to_play", "Pay to play", o?.pay_to_play]] as const).map(([n, l, c]) => <label key={n} className="inline-flex items-center gap-1.5"><input type="checkbox" name={n} defaultChecked={Boolean(c)} className="size-4 accent-yellow" />{l}</label>)}</div>
        <L label="Eligibility notes"><input name="eligibility_notes" defaultValue={o?.eligibility_notes ?? ""} className={field} /></L>
        <L label="Why it helps an application"><textarea name="value_note" rows={2} defaultValue={o?.value_note ?? ""} className={field} /></L>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter className="mt-0"><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </>);
}
