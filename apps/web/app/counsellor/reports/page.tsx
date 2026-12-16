import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { LmsChip } from "@/components/counsellor/lms-chip";
import { fmtDate } from "@/lib/opportunity-view";

type P = { user_id: string; grade: number | null; users: { full_name: string | null; email: string } | null };
export default async function CounsellorReportsPage() {
  const db = await createClient();
  const [{ data: profiles }, { data: reports }, chip, { count: drafts }] = await Promise.all([db.from("student_profiles").select("user_id, grade, users:user_id(full_name, email)"), db.from("student_reports").select("student_id, uploaded_at"), LmsChip(), db.from("monthly_reports").select("id", { count: "exact", head: true }).eq("status", "draft")]);
  const rows = ((profiles ?? []) as unknown as P[]).map((p) => { const mine = (reports ?? []).filter((r) => r.student_id === p.user_id); return { id: p.user_id, name: p.users?.full_name ?? p.users?.email ?? "Student", grade: p.grade, n: mine.length, last: mine.map((r) => r.uploaded_at as string).sort().pop() ?? null }; }).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight text-ink">Reports</h1><p className="mt-1 text-sm text-ink-secondary">Recommendations, predicted grades and transcripts, by student and year.</p></div><div className="flex flex-wrap items-center gap-3"><Link href="/counsellor/reports/family" className="flex min-h-[42px] items-center gap-2 rounded-md border border-border-soft bg-surface-raised px-4 text-sm font-bold text-ink transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-yellow">Monthly family reports{drafts ? <span className="rounded-pill bg-yellow px-2 py-0.5 text-xs">{drafts} to review</span> : null}</Link>{chip}</div></div>
      {rows.length ? <Card className="p-0"><ul className="divide-y divide-border-soft">{rows.map((r) => <li key={r.id}><Link href={`/counsellor/reports/${r.id}`} className="grid min-h-16 items-center gap-x-5 px-5 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-yellow sm:grid-cols-[minmax(0,1.4fr)_120px_120px_minmax(0,1fr)_20px]"><span className="font-semibold text-ink">{r.name}</span><span className="text-sm text-ink-secondary">{r.grade ? `Grade ${r.grade}` : "Grade not set"}</span><span className="text-sm text-ink">{r.n} {r.n === 1 ? "report" : "reports"}</span><span className="text-sm text-ink-secondary">{r.last ? `Latest ${fmtDate(r.last)}` : "Nothing uploaded"}</span><ChevronRight className="size-4 text-ink-tertiary" aria-hidden /></Link></li>)}</ul></Card> : <Card><p className="text-sm text-ink-secondary">No students on your caseload yet.</p></Card>}
    </div>
  );
}
