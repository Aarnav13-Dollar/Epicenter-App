import Link from "next/link";
import { redirect } from "next/navigation";
import { Brain, Check, Compass, Feather, Heart, MapPin, Puzzle, type LucideIcon } from "lucide-react";
import { Card, StatusPill, buttonVariants, cn } from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadAssessments, loadAttempts, retakeSuggested } from "@/lib/assessments";
import { latestRelease } from "@/lib/compass";
import { attemptsFor, resultLine, type AttemptResult } from "@/lib/attempt-review";
import { fmtDate } from "@/lib/opportunity-view";
import { CompassScores } from "@/components/compass/compass-scores";
import { Portrait } from "@/components/compass/portrait";
import { CompassView } from "@/components/compass/compass-view";

const ICON: Record<string, LucideIcon> = { interests: Heart, personality: Brain, reasoning: Puzzle, story: Feather, university_life: MapPin };

export default async function AssessmentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const [tests, attempts, release, { data: results }] = await Promise.all([loadAssessments(db), loadAttempts(db, user.id), latestRelease(db, user.id), db.rpc("my_attempt_results")]);
  const done = tests.filter((t) => attempts.some((a) => a.assessment_id === t.id && a.status === "complete")).length;
  return (
    <div className="flex flex-col gap-6">
      <div><p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Student Compass</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Assessments</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-secondary">Five short activities that build one picture of you: what you enjoy, how you work, how you think, your story in your own words, and the university life you want. Take them in any order, at school or at home.</p></div>
      <ul className="grid gap-4 md:grid-cols-2">{tests.map((t) => {
        const mine = attempts.filter((a) => a.assessment_id === t.id);
        const open = mine.find((a) => a.status === "in_progress"); const complete = mine.find((a) => a.status === "complete");
        const Icon = ICON[t.key] ?? Puzzle;
        return <li key={t.id}><Card className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3"><span className="grid size-11 place-items-center rounded-md bg-surface-muted text-ink"><Icon className="size-5" aria-hidden /></span>
            {open ? <StatusPill status="pending" label="In progress" /> : complete ? <StatusPill status="complete" label="Done" /> : null}</div>
          <h2 className="mt-4 text-lg font-bold text-ink">{t.title}</h2><p className="mt-1 flex-1 text-sm text-ink-secondary">{t.summary}</p>
          <div className="mt-4 flex items-center justify-between gap-3"><span className="text-xs text-ink-secondary">About {t.minutes} minutes</span>
            <Link href={`/student/assessments/${t.key}`} className={buttonVariants({ size: "sm", variant: complete && !open ? "tertiary" : "primary" })}>{open ? "Continue" : complete ? "Retake" : "Start"}<span className="sr-only"> {t.title}</span></Link></div>
          {complete && retakeSuggested(complete.completed_at) ? <p className="mt-2 text-xs text-ink-secondary">It has been over a year, so this is a good time to retake it.</p> : null}
          {attemptsFor(attempts, t.id).length ? <div className="mt-4 border-t border-border-soft pt-3"><p className="text-xs font-semibold text-ink-secondary">Your attempts</p><ul className="mt-1.5 flex flex-col gap-1.5">{attemptsFor(attempts, t.id).map((a) => <li key={a.id} className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0"><span className="font-semibold text-ink">{fmtDate(a.completed_at!)}</span><span className="block text-xs text-ink-secondary">{resultLine(t.kind, t.key, ((results ?? []) as AttemptResult[]).find((r) => r.attempt_id === a.id))}</span></span><Link href={`/student/assessments/attempts/${a.id}`} className="shrink-0 text-sm font-semibold text-ink underline underline-offset-4">See my answers<span className="sr-only"> to {t.title}, {fmtDate(a.completed_at!)}</span></Link></li>)}</ul></div> : null}
        </Card></li>;
      })}</ul>
      {release ? <section aria-label="Your Compass" className="flex flex-col gap-4"><h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink"><Compass className="size-6" aria-hidden />Your Compass</h2><Portrait sentences={release.content.portrait} evidence={release.content.portraitEvidence} title="Who you are" sub="Written from your own answers and results, and reviewed by your counsellor." /><CompassView content={release.content} forStudent /><CompassScores results={(results ?? []) as AttemptResult[]} /></section>
        : done ? <Card className="flex items-center gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-pill bg-complete-bg text-complete-ink"><Check aria-hidden /></span><div><p className="font-semibold text-ink">Your results are with your counsellor.</p><p className="text-sm text-ink-secondary">They will go through them and share your Compass here.{done < tests.length ? ` You have ${tests.length - done} left to take whenever you like.` : ""}</p></div></Card> : null}
      <footer className={cn("border-t border-border-soft pt-4 text-xs leading-relaxed text-ink-tertiary")}>{tests.map((t) => <p key={t.id}><span className="font-semibold">{t.title}:</span> {t.attribution} {t.attribution_url ? <a className="underline" href={t.attribution_url} target="_blank" rel="noreferrer">Licence</a> : null}</p>)}</footer>
    </div>
  );
}
