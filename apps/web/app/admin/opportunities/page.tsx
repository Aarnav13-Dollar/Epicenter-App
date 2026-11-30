import { createClient } from "@/lib/supabase/server";
import { Card } from "@epicenter/ui";
import { loadOpportunities } from "@/lib/opportunities";
import { DiscoveryPanel, OpportunityBrowser, ResolveFlag, ReviewControls } from "@/components/opportunities/opportunity-controls";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityForm } from "@/components/opportunities/opportunity-form";
import { fmtDate } from "@/lib/opportunity-view";

const REASON: Record<string, string> = { link_broken: "Link doesn't work", wrong_deadline: "Wrong deadline", expired: "No longer runs", not_eligible: "Not eligible", other: "Other" };

export default async function AdminOpportunitiesPage() {
  const db = await createClient();
  const all = await loadOpportunities(db);
  const [{ data: flags }, { data: runs }] = await Promise.all([
    db.from("opportunity_flags").select("id, opportunity_id, reason, detail, created_at").is("resolved_at", null).order("created_at"),
    db.from("discovery_runs").select("inserted, candidates, searches, created_at").order("created_at", { ascending: false }).limit(1),
  ]);
  const pending = all.filter((o) => o.status === "pending");
  const live = all.filter((o) => o.status === "approved" || o.status === "expired");
  const last = runs?.[0];
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-bold tracking-tight text-ink">Opportunities</h1><p className="mt-2 text-sm text-ink-secondary">{live.length} verified · {pending.length} to review · {flags?.length ?? 0} flagged. Nothing reaches students until it is approved.</p></div><OpportunityForm label="Add opportunity" variant="primary" /></div>
      <div><DiscoveryPanel />{last ? <p className="mt-2 text-xs text-ink-secondary">Last search {fmtDate(last.created_at as string)}: {last.candidates} found, {last.inserted} new, {last.searches} web searches.</p> : null}</div>
      <section aria-label="Review queue" className="flex flex-col gap-4"><h2 className="text-xl font-bold text-ink">Review queue</h2>
        {pending.length ? <ul className="grid gap-4 xl:grid-cols-2">{pending.map((o) => <li key={o.id}><OpportunityCard o={o} review>{o.grounding_urls.length ? <details className="basis-full text-xs text-ink-secondary"><summary className="cursor-pointer">Search sources ({o.grounding_urls.length})</summary><ul className="mt-1">{o.grounding_urls.map((u, i) => <li key={u}><a className="underline" href={u} target="_blank" rel="noreferrer">Source {i + 1}</a></li>)}</ul></details> : null}<ReviewControls o={o} /></OpportunityCard></li>)}</ul> : <Card><p className="text-sm text-ink-secondary">The queue is clear.</p></Card>}</section>
      {flags?.length ? <section aria-label="Flags" className="flex flex-col gap-3"><h2 className="text-xl font-bold text-ink">Flagged by counsellors</h2>{flags.map((f) => { const o = all.find((x) => x.id === f.opportunity_id); return <Card key={f.id as string} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-ink">{o?.title ?? "A school opportunity"}</p><p className="text-sm text-ink-secondary">{REASON[f.reason as string]}{f.detail ? `: ${f.detail}` : ""}</p></div><div className="flex gap-2">{o ? <OpportunityForm o={o} label="Edit" /> : null}<ResolveFlag id={f.id as string} /></div></Card>; })}</section> : null}
      <section className="flex flex-col gap-4"><h2 className="text-xl font-bold text-ink">Database</h2><OpportunityBrowser items={live} mode="admin" /></section>
    </div>
  );
}
