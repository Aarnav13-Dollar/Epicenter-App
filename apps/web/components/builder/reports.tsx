"use client";

import { useEarlyText } from "@/lib/use-early-text";
import { useState } from "react";
import { AiBadge, Button, Card, StatusPill } from "@epicenter/ui";
import type { MonthlyReport } from "@/lib/profile-builder";
import { draftMonthlyReport, releaseMonthlyReport } from "@/lib/actions/profile-builder";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { fmtDate } from "@/lib/opportunity-view";

const monthName = (m: string) => new Date(`${m.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export function ReportCard({ r }: { r: MonthlyReport }) {
  const dated = r.facts.next.filter((n) => n.date);
  return <Card className="p-5"><div className="flex items-center justify-between gap-2"><h3 className="font-bold text-ink">{monthName(r.month)}</h3>{r.ai_used ? <AiBadge /> : null}</div><p className="mt-2 whitespace-pre-wrap text-sm text-ink">{r.body}</p>
    {dated.length ? <ul className="mt-3 flex flex-col gap-1 text-sm text-ink-secondary">{dated.map((n) => <li key={n.title}><span className="font-semibold text-ink">{fmtDate(n.date!)}</span> {n.title}</li>)}</ul> : null}</Card>;
}
function Draft({ r }: { r: MonthlyReport }) {
  const [body, setBody] = useState(r.body); const early = useEarlyText<HTMLTextAreaElement>(setBody); const { busy, error, run } = useAction();
  return <Card className="p-5"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-ink">{monthName(r.month)}</h3><StatusPill status="pending" label="Draft, not visible yet" />{r.ai_used ? <AiBadge /> : null}</div>
    <label className="mt-3 block text-sm font-medium text-ink">Report text<textarea rows={5} maxLength={3000} ref={early} value={body} onChange={(e) => setBody(e.target.value)} className="mt-1 w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-yellow" /></label>
    <details className="mt-2 text-xs text-ink-secondary"><summary className="w-fit cursor-pointer underline">Facts used</summary><p className="mt-1">Completed: {r.facts.done.join(", ") || "none"}. In progress: {r.facts.inProgress.join(", ") || "none"}. Next: {r.facts.next.map((n) => n.title).join(", ") || "none"}.</p></details>
    {error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}
    <div className="mt-3 flex items-center gap-3"><Button size="sm" disabled={busy} onClick={() => run(() => releaseMonthlyReport(r.id, body))}>{busy ? "Releasing…" : "Release report"}</Button><span className="text-xs text-ink-secondary">Sends it to the student, and to parents who agree to the current consent.</span></div></Card>;
}
export function ReportsPanel({ studentId, reports }: { studentId: string; reports: MonthlyReport[] }) {
  const { busy, error, run } = useAction();
  const thisMonth = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 7);
  const current = reports.find((r) => r.month.slice(0, 7) === thisMonth);
  return <section aria-label="Monthly reports" className="flex flex-col gap-3"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-ink">Monthly reports</h2>{current?.status === "released" ? null : <Button size="sm" variant="tertiary" disabled={busy} onClick={() => run(() => draftMonthlyReport(studentId))}>{busy ? "Drafting…" : current ? "Redraft" : "Draft this month's report"}</Button>}</div>
    {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
    {reports.length ? reports.map((r) => (r.status === "draft" ? <Draft key={r.id + r.body} r={r} /> : <ReportCard key={r.id} r={r} />)) : <Card className="p-5"><p className="text-sm text-ink-secondary">No reports yet. Draft one, review it, and release it when you&rsquo;re happy.</p></Card>}</section>;
}
