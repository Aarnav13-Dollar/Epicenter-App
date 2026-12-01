import { CalendarDays, FileText } from "lucide-react";
import { AiBadge, Card, CardDescription, CardHeader, CardTitle, StatusPill } from "@epicenter/ui";
import type { FamilyView } from "@/lib/family";
import { firstName } from "@/lib/names";
import { fmtDate, verticalLabel } from "@/lib/opportunity-view";
import { ReportCard } from "@/components/builder/reports";
import type { ReactNode } from "react";

const APP: Record<string, string> = { preparing: "Preparing", submitted: "Submitted", interview_requested: "Interview requested", offer_received: "Offer received", rejected: "Not offered a place" };
const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-ink-secondary">{children}</p>;
const when = (p: FamilyView["plan"][number]) => (!p.date ? "Date not published" : p.dateKind === "deadline" ? `Closes ${fmtDate(p.date)}` : p.dateKind === "expected" ? "Expected, date not confirmed" : `Aim to finish by ${fmtDate(p.date)}`);

// Plan reasons are written to the student. Reworded for a parent; the date is already shown above them.
const forParent = (reasons: string[]) => reasons.filter((r) => !r.startsWith("Closes ")).map((r) => r
  .replace("one of your biggest gaps", "one of the bigger gaps").replace("Builds on something you already do, with you leading it", "Builds on something already under way, now in the lead")
  .replace(/\byour subject area\b/i, "the subject area").replace(/\byour\b/gi, "the").replace(/\byou\b/gi, "the student"));
/** Read-only. Rendered for the parent and, identically, in the student's preview. */
export function FamilyDashboard({ view: v, label, phase }: { view: FamilyView; label: string; phase: string }) {
  const first = firstName(v.student.name, "Your child");
  return (
    <div className="flex flex-col gap-6" data-testid="family-dashboard">
      <div><p className="text-sm font-semibold text-ink-secondary">{label}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{first} is {phase}</h1>{v.student.major ? <p className="mt-2 text-sm text-ink-secondary">Interested in {v.student.major}</p> : null}</div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card><CardHeader><CardTitle>This month&rsquo;s priorities</CardTitle><CardDescription>From {first}&rsquo;s plan. The counsellor can adjust it.</CardDescription></CardHeader>
            {v.plan.length ? <ul className="flex flex-col divide-y divide-border-soft">{v.plan.map((p) => <li key={p.title} className="py-3 first:pt-0 last:pb-0"><p className="font-semibold text-ink">{p.title}</p><p className="text-sm text-ink-secondary">{when(p)} · about {p.hours} hours · {verticalLabel(p.vertical)}</p>{forParent(p.reasons)[0] ? <p className="mt-1 text-sm text-ink">{forParent(p.reasons).slice(0, 2).join(". ")}.</p> : null}</li>)}</ul> : <Empty>No priorities set for this month yet.</Empty>}</Card>
          <section aria-label="Monthly reports" className="flex flex-col gap-3"><h2 className="text-lg font-bold text-ink">Monthly reports</h2>{v.reports.length ? v.reports.map((r) => <ReportCard key={r.id} r={{ id: r.id, month: r.month, body: r.body, ai_used: r.ai_used, status: "released", released_at: null, facts: { done: [], inProgress: [], next: r.facts?.next ?? [] } }} />) : <Card className="p-5"><Empty>The counsellor shares a short report here each month.</Empty></Card>}</section>
          <Card><CardHeader><CardTitle>Universities and applications</CardTitle><CardDescription>The list approved with the counsellor.</CardDescription></CardHeader>
            {v.shortlist.length ? <ul className="flex flex-col divide-y divide-border-soft">{v.shortlist.map((s) => <li key={s.university + s.course} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><p className="font-semibold text-ink">{s.university}</p><p className="text-sm text-ink-secondary">{[s.course, s.country, s.deadline ? `Deadline ${fmtDate(s.deadline)}` : null].filter(Boolean).join(" · ")}</p></div>{s.application ? <span className="text-sm font-semibold text-ink">{s.decision === "accepted" ? "Accepted" : s.decision === "declined" ? "Declined" : APP[s.application] ?? s.application}</span> : null}{s.category ? <StatusPill status={s.category} /> : null}</li>)}</ul> : <Empty>No approved universities yet.</Empty>}</Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card><CardHeader><CardTitle>Coming up</CardTitle></CardHeader>{v.deadlines.length ? <ul className="flex flex-col gap-3">{v.deadlines.map((d) => <li key={d.title + d.date} className="flex gap-3"><CalendarDays className="mt-0.5 size-4 shrink-0 text-ink-tertiary" aria-hidden /><div><p className="text-sm font-semibold text-ink">{d.title}</p><p className="text-sm text-ink-secondary">{fmtDate(d.date)}{d.status === "pending_review" ? " · with the counsellor" : ""}</p></div></li>)}</ul> : <Empty>Nothing due soon.</Empty>}</Card>
          <Card><CardHeader><CardTitle>Meetings</CardTitle></CardHeader>{v.meetings.length ? <ul className="flex flex-col gap-2">{v.meetings.map((m) => <li key={m.starts_at} className="text-sm text-ink">{new Date(m.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</li>)}</ul> : <Empty>No meetings booked.</Empty>}</Card>
          <Card><CardHeader><CardTitle>Notes for family</CardTitle></CardHeader>{v.notes.length ? <ul className="flex flex-col gap-4">{v.notes.map((n) => <li key={n.id}><div className="mb-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-ink-secondary">{fmtDate(n.created_at)}</span>{n.ai_cleaned ? <AiBadge /> : null}</div><p className="whitespace-pre-wrap text-sm text-ink">{n.text}</p></li>)}</ul> : <Empty>No notes yet.</Empty>}</Card>
          {v.compass?.length ? <Card><CardHeader><CardTitle>Strengths</CardTitle><CardDescription>Shared by the counsellor.</CardDescription></CardHeader><ul className="flex flex-col gap-2 text-sm text-ink">{v.compass.map((c) => <li key={c}>{c}</li>)}</ul></Card> : null}
          {v.documents.length ? <Card><CardHeader><CardTitle>Shared by {first}</CardTitle></CardHeader><ul className="flex flex-col gap-2">{v.documents.map((d) => <li key={d.id}>{d.url ? <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4"><FileText className="size-4" aria-hidden />{d.path.split("/").pop()}</a> : <span className="text-sm text-ink">{d.path.split("/").pop()}</span>}</li>)}</ul></Card> : null}
        </div>
      </div>
    </div>
  );
}
