"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Card } from "@epicenter/ui";
import { NO_FILTERS, filterAlumni, type AlumniFilters, type AlumniProfile, type BuddyStatus } from "@/lib/alumni";
import { AlumniCard } from "./alumni-card";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

export function AlumniDirectory({ alumni, requests }: { alumni: AlumniProfile[]; requests: Record<string, BuddyStatus> }) {
  const [f, setF] = useState<AlumniFilters>(NO_FILTERS);
  const shown = useMemo(() => filterAlumni(alumni, f), [alumni, f]);
  const set = <K extends keyof AlumniFilters>(k: K, v: AlumniFilters[K]) => setF((x) => ({ ...x, [k]: v }));
  const uniq = (xs: (string | number)[]) => [...new Set(xs.map(String))].sort();
  const selects = [
    ["University", "university", "All universities", uniq(alumni.map((a) => a.university_name))], ["Country", "country", "All countries", uniq(alumni.map((a) => a.country))],
    ["Course", "course", "Any course", uniq(alumni.map((a) => a.course))], ["Indus graduation year", "year", "Any year", uniq(alumni.map((a) => a.indus_graduation_year)).reverse()],
  ] as const;
  return (
    <div className="flex flex-col gap-7">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 pt-6 text-center">
        <h1 className="text-5xl font-bold leading-tight tracking-tight text-ink"><span className="box-decoration-clone rounded-xl bg-yellow px-4 py-1">Alumni Network</span></h1>
        <p className="text-lg text-ink-secondary">Learn from Indus students who&rsquo;ve been where you&rsquo;re going.</p>
        <label className="relative mt-2 block w-full rounded-xl border border-black/[0.08] bg-glass p-2 shadow-glass backdrop-blur-glass"><span className="sr-only">Search alumni</span>
          <Search className="absolute left-6 top-1/2 size-5 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <input value={f.query} onChange={(e) => set("query", e.target.value)} placeholder="Search by name, university, course or country" className="w-full rounded-lg bg-surface-muted py-3.5 pl-12 pr-4 text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-2 focus-visible:ring-yellow" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {selects.map(([label, key, any, options]) => (
          <label key={key} className="flex flex-col gap-1.5 text-sm font-medium text-ink">{label}
            <select value={f[key]} onChange={(e) => set(key, e.target.value)} className={field}><option value="">{any}</option>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-secondary">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={f.mentoring} onChange={(e) => set("mentoring", e.target.checked)} className="size-4 accent-yellow" />Open to mentoring</label>
        <span aria-live="polite">{shown.length} {shown.length === 1 ? "person" : "people"}</span>
      </div>
      {shown.length === 0 ? <Card><p className="text-sm text-ink-secondary">No alumni match. Try clearing a filter.</p></Card> : null}
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="alumni-list">{shown.map((a) => <li key={a.id}><AlumniCard a={a} status={requests[a.id]} /></li>)}</ul>
      {alumni.some((a) => a.is_demo) ? <p className="text-center text-xs text-ink-tertiary">Demo profiles: people marked Demo are made up for this preview.</p> : null}
    </div>
  );
}
