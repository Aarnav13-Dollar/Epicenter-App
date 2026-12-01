"use client";

import { Search } from "lucide-react";
import { useEarlyText } from "@/lib/use-early-text";
import { NO_FILTER, OPP_SUBJECTS, OPP_TYPES, VERTICALS, type OppFilter } from "@/lib/opportunity-view";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const Pick = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) => (
  <select aria-label={label} className={field} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);
/** The one search, for students and counsellors. */
export function OpportunityFilters({ f, onChange, count }: { f: OppFilter; onChange: (f: OppFilter) => void; count: number }) {
  const set = <K extends keyof OppFilter>(k: K) => (v: OppFilter[K]) => onChange({ ...f, [k]: v });
  const early = useEarlyText<HTMLInputElement>((q) => onChange({ ...f, q }));
  return (
    <div className="flex flex-col gap-2">
      <label className="relative"><span className="sr-only">Search opportunities</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden /><input ref={early} value={f.q} onChange={(e) => set("q")(e.target.value)} placeholder="Search by name, organiser or subject" className={`${field} py-3 pl-9`} /></label>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Pick label="Subject" value={f.subject} onChange={set("subject")} options={[["", "All subjects"], ...Object.entries(OPP_SUBJECTS)]} />
        <Pick label="Type" value={f.type} onChange={set("type")} options={[["", "All types"], ...Object.entries(OPP_TYPES)]} />
        <Pick label="Area" value={f.vertical} onChange={set("vertical")} options={[["", "All areas"], ...Object.entries(VERTICALS)]} />
        <Pick label="Deadline" value={f.within} onChange={set("within")} options={[["", "Any deadline"], ["30", "Within a month"], ["90", "Within three months"], ["365", "Within a year"], ["any", "Start any time"]]} />
        <Pick label="Cost" value={f.cost} onChange={set("cost")} options={[["", "Free or paid"], ["free", "Free"], ["paid", "Paid"]]} />
        <Pick label="Format" value={f.format} onChange={set("format")} options={[["", "Online or in person"], ["online", "Online"], ["in_person", "In person"]]} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 py-1"><label className="inline-flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-yellow" checked={f.india} onChange={(e) => set("india")(e.target.checked)} />Open to students in India</label>
        <div className="flex items-center gap-4 text-sm text-ink-secondary">{JSON.stringify(f) !== JSON.stringify(NO_FILTER) ? <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => onChange(NO_FILTER)}>Clear</button> : null}<span aria-live="polite">{count} {count === 1 ? "result" : "results"}</span></div></div>
    </div>
  );
}
