import { createClient } from "@/lib/supabase/server";
import { loadOpportunities } from "@/lib/opportunities";
import { OpportunityBrowser, ReviewControls } from "@/components/opportunities/opportunity-controls";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityForm } from "@/components/opportunities/opportunity-form";

export default async function CounsellorOpportunitiesPage() {
  const db = await createClient();
  const all = await loadOpportunities(db);
  const [{ data: hides }, { data: flags }] = await Promise.all([db.from("opportunity_hides").select("opportunity_id"), db.from("opportunity_flags").select("opportunity_id").is("resolved_at", null)]);
  const pending = all.filter((o) => o.scope === "school" && o.status === "pending");
  const live = all.filter((o) => o.status === "approved" || o.status === "expired");
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-bold tracking-tight text-ink">Opportunities</h1><p className="mt-2 max-w-2xl text-sm text-ink-secondary">Everything here was checked against its official page. Add your own for your school, hide anything you don&rsquo;t want recommended, and flag what looks wrong.</p></div><OpportunityForm label="Add for our school" variant="primary" /></div>
      {pending.length ? <section aria-label="Review queue" className="flex flex-col gap-4"><h2 className="text-xl font-bold text-ink">Waiting for approval at your school</h2><ul className="grid gap-4 xl:grid-cols-2">{pending.map((o) => <li key={o.id}><OpportunityCard o={o} review><ReviewControls o={o} /></OpportunityCard></li>)}</ul></section> : null}
      <OpportunityBrowser items={live} mode="staff" hidden={(hides ?? []).map((h) => h.opportunity_id as string)} flagged={(flags ?? []).map((f) => f.opportunity_id as string)} />
    </div>
  );
}
