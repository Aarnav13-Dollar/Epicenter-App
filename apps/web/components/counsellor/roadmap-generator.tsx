"use client";

import { useEffect, useState } from "react";
import { Check, Lock, Sparkles, Trash2 } from "lucide-react";
import { AiBadge, Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import type { RoadmapDraft } from "@epicenter/ai";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { useToast } from "@/components/shared/toast";
import { adoptRefined, approveRoadmap, discardRoadmap, draftRoadmap } from "@/lib/actions/roadmap-draft";
import { fmtDate } from "@/lib/opportunity-view";

const field = "rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const IDEAS = ["Generate a roadmap for this student's summer", "Plan the next 3 months", "Plan this term around UCAS"];
export function GenerateRoadmap({ studentId, hasDraft }: { studentId: string; hasDraft: boolean }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState(""); const { busy, error, run } = useAction();
  return (<><Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Sparkles aria-hidden />Help me generate a roadmap</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>Generate a roadmap</DialogTitle><DialogDescription>Say what you need in your own words. You get a draft to edit. Nothing reaches the student until you approve it.{hasDraft ? " This replaces the draft you have open." : ""}</DialogDescription></DialogHeader>
      <form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => draftRoadmap(studentId, text)); if (!r.error) { setOpen(false); setText(""); reveal(); } }} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">What should it cover?<textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={IDEAS[0]} className={field} /></label>
        <div className="flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} type="button" onClick={() => setText(i)} className="rounded-pill border border-border-strong bg-surface-raised px-3 py-1.5 text-xs text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow">{i}</button>)}</div>
        <p className="text-xs text-ink-secondary">Reads the profile, grades, Compass, University &amp; life answers, activities, achievements, plan, roadmap and all notes, including counsellor-only ones. It plans writing, and never does it.</p>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy || text.trim().length < 4}>{busy ? "Drafting…" : "Draft it"}</Button></DialogFooter>
      </form></DialogContent></Dialog></>);
}
/** The draft arrives with the refreshed page, below the milestones. Bring it into view once it is there. */
function reveal(tries = 40) { const el = document.getElementById("roadmap-draft"); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); else if (tries) setTimeout(() => reveal(tries - 1), 150); }
interface Edit { title: string; due: string; note: string; on: boolean }
export function RoadmapDraftPanel({ draftId, request, draft, aiUsed, firstName, requested = false }: { draftId: string; request: string; draft: RoadmapDraft; aiUsed: boolean; firstName: string; requested?: boolean }) {
  const fact = (id: string) => draft.facts.find((f) => f.id === id)?.text ?? id; const secret = (e: string[]) => e.some((x) => x.startsWith("X-") || x.startsWith("C-"));
  const [titles, setTitles] = useState<Record<string, string>>(() => Object.fromEntries(draft.milestones.map((m) => [m.id, m.title])));
  // A reason that rests on counsellor-only material is never pre-filled for the student.
  const [edits, setEdits] = useState<Record<string, Edit>>(() => Object.fromEntries(draft.milestones.flatMap((m) => m.tasks.map((t) => [t.id, { title: t.title, due: t.due, note: secret(t.evidence) ? "" : t.why, on: true }]))));
  const set = (id: string, p: Partial<Edit>) => setEdits((x) => ({ ...x, [id]: { ...x[id]!, ...p } })); const [asking, setAsking] = useState(false); const { busy, error, run } = useAction(); const toast = useToast();
  const [refine, setRefine] = useState<"working" | "ready" | "none">(aiUsed ? "none" : "working");
  useEffect(() => { if (aiUsed) return; let live = true; fetch("/api/ai/roadmap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: draftId }) }).then((r) => r.json()).then((r: { ready?: boolean }) => live && setRefine(r.ready ? "ready" : "none")).catch(() => live && setRefine("none")); return () => { live = false; }; }, [draftId, aiUsed]);
  const count = Object.values(edits).filter((e) => e.on).length;
  const approve = async () => {
    const r = await run(() => approveRoadmap(draftId, draft.milestones.map((m) => ({ title: titles[m.id] ?? m.title, tasks: m.tasks.filter((t) => edits[t.id]!.on).map((t) => ({ id: t.id, title: edits[t.id]!.title, due: edits[t.id]!.due, note: edits[t.id]!.note, category: t.category, vertical: t.vertical })) }))));
    if (!r.error) { setAsking(false); toast({ text: `${count} ${count === 1 ? "task" : "tasks"} added to ${firstName}'s roadmap` }); }
  };
  return (
    <Card id="roadmap-draft" className="scroll-mt-6 border-t-4 border-t-yellow" data-testid="roadmap-draft">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>Draft roadmap: {draft.window.label}</CardTitle><CardDescription>{requested ? <>{firstName} asked: </> : null}&ldquo;{request}&rdquo;. {fmtDate(draft.window.from)} to {fmtDate(draft.window.to)}. {firstName} can&rsquo;t see this draft.</CardDescription></div><div className="flex min-h-9 items-center gap-2" aria-live="polite">{aiUsed ? <AiBadge label="AI-generated" /> : refine === "ready" ? <><AiBadge label="AI-generated" /><Button size="sm" variant="tertiary" disabled={busy} onClick={() => run(() => adoptRefined(draftId))}>Use the tailored version</Button></> : <span className="text-xs text-ink-secondary">{refine === "working" ? "Built from rules. Looking for a more tailored version…" : "Built from rules and the student's record."}</span>}</div></div>
      <div className="mt-5 flex flex-col gap-6">{draft.milestones.map((m) => <section key={m.id}><input aria-label="Milestone name" value={titles[m.id]} onChange={(e) => setTitles((x) => ({ ...x, [m.id]: e.target.value }))} className={`${field} w-full max-w-lg font-bold`} />
        <ul className="mt-2 flex flex-col divide-y divide-border-soft">{m.tasks.map((t) => { const e = edits[t.id]!; return <li key={t.id} className="flex gap-3 py-3"><input type="checkbox" aria-label={`Include ${t.title}`} checked={e.on} onChange={(x) => set(t.id, { on: x.target.checked })} className="mt-2.5 size-4 shrink-0 accent-yellow" />
          <div className={`flex min-w-0 flex-1 flex-col gap-2 ${e.on ? "" : "opacity-50"}`}><div className="flex flex-wrap gap-2"><input aria-label="Task" value={e.title} disabled={!e.on} onChange={(x) => set(t.id, { title: x.target.value })} className={`${field} min-w-60 flex-1`} /><input aria-label="Due date" type="date" value={e.due} disabled={!e.on} onChange={(x) => set(t.id, { due: x.target.value })} className={field} /></div>
            <p className="text-sm text-ink-secondary"><span className="font-semibold text-ink">Why: </span>{t.why}</p>
            <label className="flex flex-col gap-1 text-xs text-ink-secondary">What {firstName} reads (optional)<input value={e.note} disabled={!e.on} onChange={(x) => set(t.id, { note: x.target.value })} className={field} /></label>
            {t.evidence.some((x) => x.startsWith("X-")) ? <p className="flex items-center gap-1.5 text-xs font-semibold text-ink"><Lock className="size-3.5" aria-hidden />Draws on a counsellor-only note. Check the wording before approving.</p> : null}
            <details className="text-xs text-ink-secondary"><summary className="w-fit cursor-pointer underline underline-offset-2">Based on</summary><ul className="mt-1 border-l-2 border-border-soft pl-3">{t.evidence.map((x) => <li key={x}>{fact(x).slice(0, 240)}</li>)}</ul></details></div></li>; })}</ul></section>)}</div>
      {error && !asking ? <p role="alert" className="mt-3 text-sm text-error-ink">{error}</p> : null}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-soft pt-4"><Button disabled={busy || !count} onClick={() => setAsking(true)}><Check aria-hidden />Review and approve {count}</Button><Button variant="ghost" disabled={busy} onClick={() => run(() => discardRoadmap(draftId))}><Trash2 aria-hidden />{requested ? "Decline request" : "Discard draft"}</Button></div>
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent strength="strong" className="bg-glass-heavy"><DialogHeader><DialogTitle>Add {count} {count === 1 ? "task" : "tasks"} to {firstName}&rsquo;s roadmap?</DialogTitle><DialogDescription>{firstName} sees the task names, dates and what you left in &ldquo;What {firstName} reads&rdquo;, and is notified. Each one still needs your confirmation when it&rsquo;s done.</DialogDescription></DialogHeader>{error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}<DialogFooter><Button variant="tertiary" onClick={() => setAsking(false)}>Keep editing</Button><Button disabled={busy} onClick={approve}>{busy ? "Adding…" : "Approve and add"}</Button></DialogFooter></DialogContent></Dialog>
    </Card>
  );
}
