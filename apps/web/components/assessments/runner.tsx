"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock } from "lucide-react";
import { Button, Card, buttonVariants, cn } from "@epicenter/ui";
import { pageSize, type Assessment, type Item } from "@/lib/assessments";
import { finishAttempt, saveAnswers, startAttempt } from "@/lib/actions/assessments";
import { FigureView } from "./figure";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const ring = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow";

export function AssessmentRunner({ assessment: a, items, initial }: {
  assessment: Assessment; items: Item[];
  initial: { attemptId: string; expiresAt: string | null; answers: Record<string, string> } | null;
}) {
  const router = useRouter();
  const size = pageSize(a.kind);
  const pages = Math.ceil(items.length / size);
  const firstOpen = initial ? items.findIndex((i) => !initial.answers[i.id]) : 0;
  const [attempt, setAttempt] = useState(initial ? { id: initial.attemptId, expiresAt: initial.expiresAt } : null);
  const [answers, setAnswers] = useState<Record<string, string>>(initial?.answers ?? {});
  const [page, setPage] = useState(firstOpen < 0 ? pages - 1 : Math.floor(firstOpen / size));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const finishing = useRef(false);

  const visible = items.slice(page * size, page * size + size);
  const answered = items.filter((i) => answers[i.id]?.trim()).length;
  const pageDone = a.kind === "timed_choice" || a.kind === "checklist" || visible.every((i) => answers[i.id]?.trim());

  const finish = useCallback(async () => {
    if (!attempt || finishing.current) return;
    finishing.current = true; setBusy(true);
    const r = await finishAttempt(attempt.id).catch(() => ({ error: "We couldn't hand that in. Please try again." }));
    setBusy(false);
    if (r.error) { finishing.current = false; setError(r.error); } else { setDone(true); router.refresh(); }
  }, [attempt, router]);

  useEffect(() => {
    if (!attempt?.expiresAt || done) return;
    const end = Date.parse(attempt.expiresAt);
    const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s); if (s === 0) void finish(); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [attempt, done, finish]);

  const begin = async () => {
    setBusy(true); setError(null);
    const r = await startAttempt(a.id).catch(() => ({ error: "We couldn't start that just now." } as { error: string }));
    setBusy(false);
    if ("attemptId" in r && r.attemptId) setAttempt({ id: r.attemptId, expiresAt: r.expiresAt ?? null }); else setError(r.error ?? "Something went wrong.");
  };
  // A checklist page that has been seen is answered: unticked means "no".
  const pageAnswers = () => Object.fromEntries(visible.map((i) => [i.id, answers[i.id] ?? (a.kind === "checklist" ? "no" : "")]));
  const go = async (next: number | "finish") => {
    if (!attempt) return;
    setBusy(true); setError(null);
    const batch = pageAnswers();
    const r = await saveAnswers(attempt.id, batch).catch(() => ({ error: "We couldn't save that. Check your connection and try again." }));
    setBusy(false);
    if (r.error && left !== 0) { setError(r.error); return; }
    setAnswers((x) => ({ ...x, ...Object.fromEntries(Object.entries(batch).filter(([, v]) => v)) }));
    if (next === "finish") { await finish(); return; }
    setPage(next); window.scrollTo({ top: 0 }); heading.current?.focus();
  };
  // Choices save straight away, so a closed tab loses nothing.
  const choose = (id: string, value: string) => {
    setAnswers((x) => ({ ...x, [id]: value }));
    if (attempt) void saveAnswers(attempt.id, { [id]: value }).then((r) => r.error && setError(r.error)).catch(() => setError("We couldn't save that answer."));
  };

  if (done) return (
    <Card className="mx-auto max-w-xl text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-pill bg-complete-bg text-complete-ink"><Check aria-hidden /></span>
      <h1 className="mt-4 text-2xl font-bold text-ink">Finished. Nice work.</h1>
      <p className="mt-2 text-sm text-ink-secondary">Your results are with your counsellor. They will go through them and share them with you.</p>
      <Link href="/student/assessments" className={cn(buttonVariants(), "mt-5")}>Back to Assessments</Link>
    </Card>
  );

  if (!attempt) return (
    <Card className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold tracking-tight text-ink">{a.title}</h1>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-secondary"><Clock className="size-4" aria-hidden />About {a.minutes} minutes · {items.length} questions</p>
      <p className="mt-4 text-sm text-ink">{a.instructions}</p>
      <p className="mt-3 text-sm text-ink-secondary">{a.time_limit_seconds ? "The clock keeps running once you start, even if you leave the page." : "Your answers save as you go, so you can stop and come back, at school or at home."} Only you and your counsellors can see your answers. Your counsellor may later share a short summary with your family.</p>
      {error ? <p role="alert" className="mt-3 text-sm text-error-ink">{error}</p> : null}
      <div className="mt-5 flex gap-2"><Button onClick={begin} disabled={busy}>{busy ? "Starting…" : "Start"}</Button><Link href="/student/assessments" className={buttonVariants({ variant: "ghost" })}>Not now</Link></div>
      <Attribution a={a} />
    </Card>
  );

  const last = page === pages - 1;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight text-ink outline-none">{a.title}</h1>
          {left !== null ? <span className={cn("inline-flex items-center gap-1.5 font-semibold tabular-nums", left < 60 ? "text-overdue-ink" : "text-ink")}><Clock className="size-4" aria-hidden /><span role="timer">{mmss(left)}</span></span> : null}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-pill bg-surface-muted" role="progressbar" aria-label="Progress" aria-valuenow={page + 1} aria-valuemin={1} aria-valuemax={pages}>
          <div className="h-full rounded-pill bg-yellow transition-[width] duration-200 ease-out motion-reduce:transition-none" style={{ width: `${((page + 1) / pages) * 100}%` }} />
        </div>
        <p className="mt-2 text-sm text-ink-secondary">{pages === items.length ? "Question" : "Page"} {page + 1} of {pages}{a.kind === "checklist" ? ". Tick the activities you would like to do." : ""}</p>
      </div>

      <Card>
        {a.kind === "checklist" ? (
          <ul className="grid gap-2 sm:grid-cols-2">{visible.map((i) => (
            <li key={i.id}><label className={cn("flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm text-ink transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-yellow", answers[i.id] === "yes" ? "border-yellow bg-[#FFF8D2] font-semibold" : "border-border-soft hover:bg-surface-subtle")}>
              <input type="checkbox" className="size-4 accent-yellow" checked={answers[i.id] === "yes"} onChange={(e) => choose(i.id, e.target.checked ? "yes" : "no")} />{i.prompt}</label></li>
          ))}</ul>
        ) : a.kind === "likert" ? (
          <div className="flex flex-col divide-y divide-border-soft">{visible.map((i) => (
            <fieldset key={i.id} className="py-3 first:pt-0 last:pb-0"><legend className="mb-2 text-sm font-semibold text-ink">{i.prompt}</legend>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-5">{i.options.map((o) => (
                <label key={o.value} className={cn("flex min-h-[44px] cursor-pointer items-center justify-center rounded-md border px-2 py-1 text-center text-xs transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-yellow", answers[i.id] === o.value ? "border-yellow bg-[#FFF8D2] font-bold text-ink" : "border-border-soft text-ink-secondary hover:bg-surface-subtle")}>
                  <input type="radio" name={i.id} value={o.value} className="sr-only" checked={answers[i.id] === o.value} onChange={() => choose(i.id, o.value)} />{o.label}</label>
              ))}</div></fieldset>
          ))}</div>
        ) : a.kind === "choice" ? (
          <div className="flex flex-col divide-y divide-border-soft">{visible.map((i) => { const scale = i.options.length === 5 && /^[1-5]$/.test(i.options[0]!.value); return (
            <fieldset key={i.id} className="py-5 first:pt-0 last:pb-0"><legend className="mb-3 text-base font-semibold text-ink">{i.prompt}</legend>
              <div className={cn("grid gap-1.5", scale ? "grid-cols-1 sm:grid-cols-5" : "sm:grid-cols-2")}>{i.options.map((o) => (
                <label key={o.value} className={cn("flex min-h-[48px] cursor-pointer items-center rounded-md border px-3 py-2 text-ink transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-yellow", scale ? "justify-center text-center text-xs" : "text-sm", answers[i.id] === o.value ? "border-yellow bg-[#FFF8D2] font-semibold" : "border-border-soft hover:bg-surface-subtle")}>
                  <input type="radio" name={i.id} value={o.value} className="sr-only" checked={answers[i.id] === o.value} onChange={() => choose(i.id, o.value)} />{o.label}</label>
              ))}</div></fieldset>); })}</div>
        ) : a.kind === "open_text" ? visible.map((i) => (
          <label key={i.id} className="flex flex-col gap-3 text-lg font-semibold text-ink">{i.prompt}
            <textarea rows={7} maxLength={4000} value={answers[i.id] ?? ""} onChange={(e) => setAnswers((x) => ({ ...x, [i.id]: e.target.value }))} onBlur={(e) => e.target.value.trim() && choose(i.id, e.target.value)}
              className="resize-y rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm font-normal text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow" /></label>
        )) : visible.map((i) => (
          <fieldset key={i.id}><legend className="mb-4 text-lg font-semibold text-ink">{i.prompt}</legend>
            {i.figure ? <div className="mb-5"><FigureView figure={i.figure} /></div> : null}
            <div className={cn("grid gap-2", i.options[0]?.figure ? (i.options.length === 4 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3") : "sm:grid-cols-2")}>{i.options.map((o) => (
              <label key={o.value} className={cn("flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border p-3 text-sm text-ink transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-yellow", answers[i.id] === o.value ? "border-yellow bg-[#FFF8D2]" : "border-border-soft hover:bg-surface-subtle")}>
                <input type="radio" name={i.id} className="sr-only" checked={answers[i.id] === o.value} onChange={() => choose(i.id, o.value)} />
                <span className="font-bold">{o.value}</span>{o.figure ? <span className="flex-1"><FigureView figure={o.figure} /></span> : o.label}</label>
            ))}</div></fieldset>
        ))}
      </Card>

      {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
      <div className="flex items-center justify-between gap-3">
        <Button variant="tertiary" disabled={page === 0 || busy} onClick={() => void go(page - 1)}><ArrowLeft aria-hidden />Back</Button>
        {confirming && a.kind === "timed_choice" && answered < items.length ? <span className="text-sm text-ink-secondary">{items.length - answered} left blank.</span> : null}
        {last ? <Button disabled={busy || !pageDone} onClick={() => { if (a.kind === "timed_choice" && answered < items.length && !confirming) setConfirming(true); else void go("finish"); }}>{busy ? "Saving…" : confirming && answered < items.length ? "Hand in anyway" : "Finish"}</Button>
          : <Button disabled={busy || !pageDone} onClick={() => void go(page + 1)}>{busy ? "Saving…" : "Next"}<ArrowRight aria-hidden /></Button>}
      </div>
      {a.time_limit_seconds ? null : <Link href="/student/assessments" className={cn("w-fit text-sm text-ink-secondary underline underline-offset-4", ring)}>Save and come back later</Link>}
      <Attribution a={a} />
    </div>
  );
}

export function Attribution({ a }: { a: Pick<Assessment, "attribution" | "attribution_url"> }) {
  return <p className="mt-4 text-xs leading-relaxed text-ink-tertiary">{a.attribution} {a.attribution_url ? <a href={a.attribution_url} target="_blank" rel="noreferrer" className="underline">Licence</a> : null}</p>;
}
