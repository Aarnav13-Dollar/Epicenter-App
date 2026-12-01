import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Card } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { ApplicationStatusPill, type ApplicationStatus, type Decision } from "@/lib/status-display";
import { groupApplications } from "@/lib/application-center";
import { loadUniversities } from "@/lib/university-data";
import { fmtDate, todayIST } from "@/lib/opportunity-view";

type Row = {
  id: string; student_id: string; status: ApplicationStatus; decision: Decision | null;
  users: { full_name: string | null; email: string | null } | null;
  shortlist_entries: { university_name: string; course: string | null; country: string | null; deadline: string | null } | null;
};
// UC5 Screen 3: the cross-caseload view a counsellor lives in during application
// season. RLS scopes it to their own students. One row per student (Stage 15 B8).
export default async function CounsellorApplicationsPage() {
  const supabase = await createClient();
  const [{ data }, universities] = await Promise.all([
    supabase.from("applications").select("id, student_id, status, decision, users:student_id(full_name, email), shortlist_entries(university_name, course, country, deadline)"),
    loadUniversities(supabase),
  ]);
  const students = groupApplications(
    ((data as Row[] | null) ?? []).map((r) => ({ id: r.id, student_id: r.student_id, name: r.users?.full_name ?? r.users?.email ?? "Student", status: r.status, decision: r.decision, university: r.shortlist_entries?.university_name ?? "University", course: r.shortlist_entries?.course ?? null, country: r.shortlist_entries?.country ?? null, deadline: r.shortlist_entries?.deadline ?? null })),
    new Map(universities.map((u) => [u.name, u.applicationSystem])), todayIST(),
  );
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-3xl font-bold tracking-tight text-ink">Applications Centre</h1><p className="mt-1 text-sm text-ink-secondary">Every live application across your caseload, one row per student. Open a row for the full list.</p></div>
      {students.length === 0 ? <Card><p className="text-sm text-ink-secondary">No live applications yet. Convert an approved shortlist entry to get started.</p></Card> : (
        <ul className="flex flex-col gap-3" data-testid="application-center">{students.map((s) => (
          <li key={s.studentId}><details className="group rounded-lg border border-border-soft bg-surface-raised shadow-glass"><summary className="grid cursor-pointer list-none items-center gap-x-5 gap-y-1 rounded-lg p-5 transition-colors hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_20px] [&::-webkit-details-marker]:hidden">
            <span className="text-base font-bold text-ink">{s.name}</span>
            <span className="text-sm text-ink"><span className="font-semibold">{s.apps.length} {s.apps.length === 1 ? "college" : "colleges"}</span><span className="block text-xs text-ink-secondary">{s.split.map(([k, n]) => `${k} ${n}`).join(" · ")}</span></span>
            <span className="text-sm text-ink">{s.next ? <><span className="font-semibold">{fmtDate(s.next.date)}</span><span className="block truncate text-xs text-ink-secondary">Next: {s.next.university}</span></> : <span className="text-ink-secondary">No deadline ahead</span>}</span>
            <span className="text-sm text-ink-secondary">{s.summary}</span><ChevronDown className="size-5 text-ink-tertiary transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
            <ul className="divide-y divide-border-soft border-t border-border-soft px-5">{s.apps.map((a) => <li key={a.id}><Link href={`/counsellor/students/${s.studentId}/applications`} className="flex flex-wrap items-center justify-between gap-3 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><span className="min-w-0"><span className="text-sm font-semibold text-ink">{a.university}</span><span className="block text-xs text-ink-secondary">{[a.system, a.course, a.deadline ? `Deadline ${fmtDate(a.deadline)}` : null].filter(Boolean).join(" · ")}</span></span><ApplicationStatusPill status={a.status} decision={a.decision} /></Link></li>)}</ul></details></li>
        ))}</ul>
      )}
    </div>
  );
}
