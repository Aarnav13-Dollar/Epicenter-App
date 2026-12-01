"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { saveGraduate } from "@/lib/actions/graduates";
import type { Graduate } from "@/lib/graduates";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow"; const label = "flex flex-col gap-1 text-sm font-medium text-ink";
export function GraduateForm({ g }: { g?: Graduate }) {
  const [open, setOpen] = useState(false); const { busy, error, run } = useAction();
  return (<><Button size="sm" variant={g ? "tertiary" : "primary"} onClick={() => setOpen(true)}>{g ? <Pencil aria-hidden /> : <Plus aria-hidden />}{g ? "Edit" : "Add a graduate"}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[88vh] overflow-auto bg-glass-heavy"><DialogHeader><DialogTitle>{g ? "Edit graduate" : "Add a graduate"}</DialogTitle><DialogDescription>A brief can be added only once their consent is recorded.</DialogDescription></DialogHeader>
      <form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => saveGraduate(g?.id ?? null, new FormData(e.currentTarget))); if (!r.error) setOpen(false); }} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]"><label className={label}>Full name<input name="full_name" required defaultValue={g?.full_name} className={field} /></label><label className={label}>Graduated<input name="graduation_year" type="number" min={2000} max={2100} required defaultValue={g?.graduation_year ?? new Date().getFullYear()} className={field} /></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className={label}>University<input name="university" defaultValue={g?.university ?? ""} className={field} /></label><label className={label}>Course<input name="course" defaultValue={g?.course ?? ""} className={field} /></label></div>
        <label className={label}>Intended path<input name="intended_path" maxLength={300} defaultValue={g?.intended_path ?? ""} className={field} /></label>
        <fieldset className="flex flex-col gap-3 rounded-md border border-border-soft p-4"><legend className="px-1 text-sm font-semibold text-ink">Consent</legend>
          <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" name="consent_given" defaultChecked={g?.consent_given} className="mt-0.5 size-4 accent-yellow" />They agreed to be archived for future students</label>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]"><label className={label}>Date<input name="consent_on" type="date" defaultValue={g?.consent_on ?? ""} className={field} /></label><label className={label}>How it was given<input name="consent_note" maxLength={300} placeholder="By email, in person" defaultValue={g?.consent_note ?? ""} className={field} /></label></div>
          <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" name="anonymise" defaultChecked={g?.anonymise} className="mt-0.5 size-4 accent-yellow" />Show without their name</label></fieldset>
        <label className={label}>Graduate Brief (PDF)<input name="brief" type="file" accept="application/pdf" className="text-sm" /></label>
        <label className={label}>Or a link to it<input name="brief_url" type="url" placeholder="https://" defaultValue={g?.brief_url ?? ""} className={field} /></label>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter></form></DialogContent></Dialog></>);
}
