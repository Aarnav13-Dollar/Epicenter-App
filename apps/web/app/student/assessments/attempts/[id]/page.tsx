import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";
import { Card } from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadAssessments, loadItems } from "@/lib/assessments";
import { answerLabel, resultLine, type AttemptResult } from "@/lib/attempt-review";
import { FigureView } from "@/components/assessments/figure";
import { fmtDate } from "@/lib/opportunity-view";

// The student's own answers to one finished attempt. RLS scopes the rows; the
// right-or-wrong marks come from attempt_marks(), which never returns a key.
export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createClient();
  const [{ data: attempt }, tests, { data: marks }, { data: results }] = await Promise.all([
    db.from("assessment_attempts").select("id, assessment_id, completed_at, assessment_responses(item_id, value)").eq("id", id).eq("student_id", user.id).eq("status", "complete").maybeSingle(),
    loadAssessments(db), db.rpc("attempt_marks", { target: id }), db.rpc("my_attempt_results"),
  ]);
  const test = tests.find((t) => t.id === attempt?.assessment_id);
  if (!attempt || !test) notFound();
  const items = await loadItems(db, test.id);
  const answers = new Map((attempt.assessment_responses as { item_id: string; value: string }[]).map((r) => [r.item_id, r.value]));
  const right = new Map(((marks ?? []) as { item_id: string; correct: boolean }[]).map((m) => [m.item_id, m.correct]));
  const result = ((results ?? []) as AttemptResult[]).find((r) => r.attempt_id === id);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div><Link href="/student/assessments" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Assessments</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{test.title}: your answers</h1>
        <p className="mt-1 text-sm text-ink-secondary">{fmtDate(attempt.completed_at as string)} · {resultLine(test.kind, test.key, result)}</p></div>
      <Card><ol className="flex flex-col divide-y divide-border-soft">{items.map((i) => {
        const v = answers.get(i.id); const label = answerLabel(i, test.kind, v); const opt = i.options.find((o) => o.value === v); const ok = right.get(i.id);
        return <li key={i.id} className="py-4 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-ink">{i.position}. {i.prompt}</p>
          {i.figure ? <div className="mt-3 max-w-60"><FigureView figure={i.figure} /></div> : null}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-ink-secondary">You answered</span>
            {label === null ? <span className="text-ink">Left blank</span> : opt?.figure ? <span className="flex items-center gap-2 font-semibold text-ink">{v}<span className="block w-24"><FigureView figure={opt.figure} /></span></span> : <span className="whitespace-pre-wrap text-ink">{label}</span>}
            {test.kind === "timed_choice" ? <span className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 text-[11px] font-bold ${ok ? "border-complete-border bg-complete-bg text-complete-ink" : "border-border-strong bg-surface-muted text-ink-secondary"}`}>{ok ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}{ok ? "Right" : "Not right"}</span> : null}
          </div></li>;
      })}</ol></Card>
    </div>
  );
}
