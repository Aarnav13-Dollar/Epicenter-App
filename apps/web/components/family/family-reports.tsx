import { AiBadge, Card } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadFamilyReports } from "@/lib/parent-report";
import { fmtDate } from "@/lib/opportunity-view";

const monthName = (m: string) => new Date(`${m.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** Stage 16 F: monthly reports the counsellor approved and sent. family_monthly_reports() checks the link and current consent. */
export async function FamilyReports({ studentId }: { studentId: string }) {
  const reports = await loadFamilyReports(await createClient(), studentId).catch(() => null);
  if (!reports) return null;
  return (
    <section id="reports" aria-label="Monthly reports" data-testid="family-reports" className="mt-8 flex scroll-mt-6 flex-col gap-3">
      <h2 className="text-xl font-bold text-ink">Monthly reports</h2>
      {reports.length ? reports.map((r) => (
        <Card key={r.id} className="p-5">
          <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-ink">{monthName(r.month)}</h3>{r.ai_used ? <AiBadge /> : null}</div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{r.body}</p>
          {r.next.some((n) => n.date) ? <ul className="mt-3 flex flex-col gap-1 text-sm text-ink-secondary">{r.next.filter((n) => n.date).map((n) => <li key={n.title + n.date}><span className="font-semibold text-ink">{fmtDate(n.date!)}</span> {n.title}</li>)}</ul> : null}
          <p className="mt-3 text-xs text-ink-tertiary">Reviewed and sent by the counsellor on {fmtDate(r.sent_at.slice(0, 10))}.</p>
        </Card>
      )) : <Card className="p-5"><p className="text-sm text-ink-secondary">The counsellor sends a short report here once a month, after reviewing it.</p></Card>}
    </section>
  );
}
