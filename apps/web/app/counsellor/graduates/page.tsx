import Link from "next/link";
import { ChevronRight, GraduationCap } from "lucide-react";
import { Card, StatusPill } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { displayName, GRAD_COLUMNS, type Graduate } from "@/lib/graduates";
import { GraduateForm } from "@/components/counsellor/graduate-form";

export default async function GraduatesPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { year } = await searchParams;
  const db = await createClient();
  const { data, error } = await db.from("graduates").select(GRAD_COLUMNS).order("graduation_year", { ascending: false }).order("full_name");
  if (error) throw new Error(error.message);
  const all = (data ?? []) as Graduate[]; const years = [...new Set(all.map((g) => g.graduation_year))];
  const pick = years.find((y) => String(y) === year) ?? null; const rows = pick ? all.filter((g) => g.graduation_year === pick) : all;
  const chip = (on: boolean) => `rounded-pill border px-3 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow ${on ? "border-ink/25 bg-glass-heavy font-semibold text-ink shadow-glass" : "border-border-soft text-ink-secondary hover:bg-surface-subtle hover:text-ink"}`;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight text-ink">Graduates Archive</h1><p className="mt-1 max-w-2xl text-sm text-ink-secondary">Where past students went, and how they got there, kept for future students with their consent.</p></div><GraduateForm /></div>
      {years.length > 1 ? <nav aria-label="Filter by class year" className="flex flex-wrap gap-2">{[null, ...years].map((y) => <Link key={y ?? "all"} href={y ? `/counsellor/graduates?year=${y}` : "/counsellor/graduates"} aria-current={y === pick ? "page" : undefined} className={chip(y === pick)}>{y ? `Class of ${y}` : "All years"}</Link>)}</nav> : null}
      {rows.length ? <Card className="p-0"><ul className="divide-y divide-border-soft">{rows.map((g) => <li key={g.id}><Link href={`/counsellor/graduates/${g.id}`} className="grid min-h-16 items-center gap-x-5 gap-y-1 px-5 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-yellow md:grid-cols-[minmax(0,1.2fr)_70px_minmax(0,1.6fr)_minmax(0,1.2fr)_auto_20px]"><span className="font-semibold text-ink">{displayName(g)}</span><span className="text-sm text-ink-secondary">{g.graduation_year}</span><span className="text-sm text-ink">{[g.course, g.university].filter(Boolean).join(", ") || "Not recorded"}</span><span className="text-sm text-ink-secondary">{g.intended_path}</span><StatusPill status={g.consent_given ? "complete" : "pending"} label={g.consent_given ? "Consent recorded" : "No consent yet"} /><ChevronRight className="size-4 text-ink-tertiary" aria-hidden /></Link></li>)}</ul></Card>
        : <Card className="flex flex-col items-center gap-3 py-12 text-center"><span className="grid size-12 place-items-center rounded-lg bg-surface-muted"><GraduationCap aria-hidden /></span><h2 className="text-xl font-bold text-ink">No graduates yet</h2><p className="max-w-md text-sm text-ink-secondary">Add a graduate with their consent, then attach their Graduate Brief for counsellors to use with future students.</p></Card>}
    </div>
  );
}
