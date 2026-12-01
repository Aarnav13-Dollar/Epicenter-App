import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { AiBadge, Card, CardDescription, CardHeader, CardTitle } from "@epicenter/ui";
import { CompassScores } from "@/components/compass/compass-scores";
import { Portrait } from "@/components/compass/portrait";
import type { FamilyView } from "@/lib/family";
import { firstName } from "@/lib/names";
import { LEVELS } from "@/lib/achievements";
import { REPORT_KINDS } from "@/lib/student-reports";
import { ibPredicted } from "@/lib/ib-total";
import { fmtDate } from "@/lib/opportunity-view";

// Read-only. Rendered for the parent and, identically, in the student's preview.
const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-ink-secondary">{children}</p>;
const name = (v: FamilyView) => firstName(v.student.name, "Your child");
const scores = (v: FamilyView) => Object.entries(v.assessments ?? {}).map(([assessment_key, s]) => ({ assessment_key, scores: s }));
const NotReleased = ({ v }: { v: FamilyView }) => <Card><CardTitle>Not shared yet</CardTitle><p className="mt-2 max-w-xl text-sm text-ink-secondary">{name(v)}&rsquo;s counsellor goes through the Compass with {name(v)} first, and can then release it to you. It will appear here.</p></Card>;
const Fact = ({ k, children }: { k: string; children: ReactNode }) => <div><dt className="text-xs font-semibold text-ink-secondary">{k}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{children}</dd></div>;
function Notes({ notes }: { notes: FamilyView["notes"] }) {
  return notes.length ? <ul className="flex flex-col gap-5">{notes.map((n) => <li key={n.id}><div className="mb-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-ink-secondary">{fmtDate(n.created_at)}</span>{n.ai_cleaned ? <AiBadge /> : null}</div><p className="max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed text-ink">{n.text}</p></li>)}</ul> : <Empty>No notes for family yet.</Empty>;
}
const portraitOf = (v: FamilyView) => (v.portrait ?? []).map((s) => ({ ...s, evidence: [], ai: false }));

export function FamilyDashboard({ view: v }: { view: FamilyView }) {
  const total = ibPredicted(v.profile.scores); const short = portraitOf(v).filter((s) => ["core", "place", "aim"].includes(s.part)).slice(0, 4);
  return (
    <div className="flex flex-col gap-6" data-testid="family-dashboard">
      <div><p className="text-sm font-semibold text-ink-secondary">{v.student.grade ? `Grade ${v.student.grade}` : "Grade not set"}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{v.student.name ?? "Your child"}</h1></div>
      <Card><dl className="grid gap-5 sm:grid-cols-3"><Fact k="Intended major">{v.student.major ?? "Not decided yet"}</Fact><Fact k="IB predicted total">{total ? `${total} of 45` : "Not set yet"}</Fact><Fact k="Next meeting">{v.meetings[0] ? when(v.meetings[0].starts_at) : "None booked"}</Fact></dl></Card>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          {short.length ? <Card><CardTitle>Who {name(v)} is</CardTitle><p className="mt-3 max-w-[68ch] text-[17px] leading-[1.7] text-ink">{short.map((s) => s.text).join(" ")}</p></Card> : <NotReleased v={v} />}
          <Card><CardHeader><CardTitle>Latest notes from the counsellor</CardTitle></CardHeader><Notes notes={v.notes.slice(0, 2)} /></Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card><CardHeader><CardTitle>Upcoming meetings</CardTitle></CardHeader>{v.meetings.length ? <ul className="flex flex-col gap-2">{v.meetings.map((m) => <li key={m.starts_at} className="text-sm text-ink">{when(m.starts_at)}</li>)}</ul> : <Empty>No meetings booked.</Empty>}</Card>
          {v.documents.length ? <Card><CardHeader><CardTitle>Shared by {name(v)}</CardTitle></CardHeader><ul className="flex flex-col gap-2">{v.documents.map((d) => <li key={d.id}><FileLink url={d.url} label={d.path.split("/").pop()!} /></li>)}</ul></Card> : null}
        </div>
      </div>
      {v.assessments ? <section aria-label="Assessment scores" className="flex flex-col gap-3"><h2 className="text-lg font-bold text-ink">Assessment scores</h2><CompassScores results={scores(v)} /></section> : null}
    </div>
  );
}
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const FileLink = ({ url, label }: { url?: string | null; label: string }) => (url ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4"><FileText className="size-4 shrink-0" aria-hidden />{label}</a> : <span className="text-sm text-ink">{label}</span>);

export function FamilyProfile({ view: v }: { view: FamilyView }) {
  const p = v.profile; const total = ibPredicted(p.scores); const tests = Object.entries(p.scores ?? {}).filter(([k]) => !/\bib\b/i.test(k));
  return (
    <div className="flex flex-col gap-5" data-testid="family-profile">
      <Card><dl className="grid gap-5 sm:grid-cols-3"><Fact k="Grade">{v.student.grade ?? "Not set"}</Fact><Fact k="Intended major">{v.student.major ?? "Not decided yet"}</Fact><Fact k="IB predicted total">{total ? `${total} of 45` : "Not set yet"}</Fact></dl></Card>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>IB subjects and predicted grades</CardTitle></CardHeader>{p.subjects?.length ? <ul className="flex flex-col divide-y divide-border-soft">{p.subjects.map((s) => <li key={s} className="flex justify-between gap-4 py-2 text-sm"><span className="text-ink">{s}</span><span className={p.predicted?.[s] ? "font-bold text-ink" : "text-ink-secondary"}>{p.predicted?.[s] ?? "Not set"}</span></li>)}</ul> : <Empty>No subjects recorded yet.</Empty>}</Card>
        <Card><CardHeader><CardTitle>Test scores</CardTitle></CardHeader>{tests.length ? <dl className="flex flex-col gap-2">{tests.map(([k, n]) => <div key={k} className="flex justify-between text-sm"><dt className="text-ink">{k}</dt><dd className="font-bold text-ink">{String(n)}</dd></div>)}</dl> : <Empty>No test scores recorded yet.</Empty>}</Card>
      </div>
      <section aria-label="Activities"><h2 className="text-lg font-bold text-ink">Extracurriculars and co-curriculars</h2>{p.activities.filter((a) => a.activity).length ? <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{p.activities.filter((a) => a.activity).map((a, i) => <li key={i}><Card className="h-full p-5"><p className="font-semibold text-ink">{a.activity}</p><p className="text-sm text-ink-secondary">{[a.role, a.duration].filter(Boolean).join(" · ")}</p></Card></li>)}</ul> : <Card className="mt-3"><Empty>No activities recorded yet.</Empty></Card>}</section>
      <Card><CardHeader><CardTitle>Achievements &amp; awards</CardTitle></CardHeader>{v.achievements.length ? <ul className="flex flex-col divide-y divide-border-soft">{v.achievements.map((a) => <li key={a.title + a.date} className="py-2.5 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-ink">{a.title}</p><p className="text-sm text-ink-secondary">{[LEVELS[a.level], a.date ? fmtDate(a.date) : null, a.description].filter(Boolean).join(" · ")}</p></li>)}</ul> : <Empty>Nothing recorded yet.</Empty>}</Card>
      {v.school_reports.length ? <Card><CardHeader><CardTitle>School reports</CardTitle><CardDescription>Shared by the counselling team.</CardDescription></CardHeader><ul className="flex flex-col gap-2">{v.school_reports.map((r) => <li key={r.id}><FileLink url={r.url} label={`${r.title}, ${REPORT_KINDS[r.kind]}, ${r.year}, version ${r.version}`} /></li>)}</ul></Card> : null}
      {v.assessments ? <section aria-label="Assessment scores" className="flex flex-col gap-3"><h2 className="text-lg font-bold text-ink">Assessment scores</h2><CompassScores results={scores(v)} /></section> : null}
    </div>
  );
}
export function FamilyCompass({ view: v }: { view: FamilyView }) {
  return <div className="flex flex-col gap-5" data-testid="family-compass">{v.portrait?.length ? <Portrait third sentences={portraitOf(v)} title={`Who ${name(v)} is`} sub={`Released by ${name(v)}'s counsellor. Written from ${name(v)}'s own answers and results.`} /> : v.portrait ? null : <NotReleased v={v} />}{v.assessments ? <CompassScores results={scores(v)} /> : null}</div>;
}
export function FamilyNotes({ view: v }: { view: FamilyView }) {
  return <div data-testid="family-notes"><Card><Notes notes={v.notes} /></Card></div>;
}
