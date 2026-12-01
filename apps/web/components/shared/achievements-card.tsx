"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { deleteAchievement, saveAchievement, savePredictedGrades } from "@/lib/actions/achievements";
import { LEVELS, type Achievement } from "@/lib/achievements";
import { fmtDate } from "@/lib/opportunity-view";
import { useAction } from "@/components/opportunities/opportunity-controls";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
export function AchievementsCard({ studentId, items, evidence, own }: { studentId: string; items: Achievement[]; evidence: Record<string, string>; own: boolean }) {
  const [editing, setEditing] = useState<Achievement | "new" | null>(null); const { busy, error, run } = useAction(); const a = editing === "new" ? null : editing;
  return (
    <Card id="achievements" className="scroll-mt-6">
      <div className="flex items-start justify-between gap-3"><div><CardTitle>Achievements &amp; awards</CardTitle><CardDescription>Prizes, results and recognition, at any level.</CardDescription></div><Button size="sm" variant="tertiary" onClick={() => setEditing("new")}><Plus aria-hidden />Add<span className="sr-only"> an achievement</span></Button></div>
      {items.length ? <ul className="mt-4 flex flex-col divide-y divide-border-soft">{items.map((x) => <li key={x.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{x.title}</p><p className="text-sm text-ink-secondary">{[LEVELS[x.level], x.achieved_on ? fmtDate(x.achieved_on) : null].filter(Boolean).join(" · ")}</p>{x.description ? <p className="mt-0.5 text-sm text-ink">{x.description}</p> : null}{x.evidence_path && evidence[x.evidence_path] ? <a href={evidence[x.evidence_path]} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ink underline underline-offset-4">View evidence</a> : null}</div>
        <Button size="sm" variant="ghost" aria-label={`Edit ${x.title}`} onClick={() => setEditing(x)}><Pencil aria-hidden /></Button><Button size="sm" variant="ghost" disabled={busy} aria-label={`Remove ${x.title}`} onClick={() => run(() => deleteAchievement(studentId, x.id))}><Trash2 aria-hidden /></Button></li>)}</ul> : <p className="mt-4 text-sm text-ink-secondary">Nothing added yet.</p>}
      <Dialog open={editing !== null} onOpenChange={(o) => { if (!o) setEditing(null); }}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>{a ? "Edit achievement" : "Add an achievement"}</DialogTitle><DialogDescription>Say what it was and when. Every recommendation can draw on it.</DialogDescription></DialogHeader>
        <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const r = await run(() => saveAchievement(studentId, a?.id ?? null, fd)); if (!r.error) setEditing(null); }} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Title<input name="title" required maxLength={160} defaultValue={a?.title} className={field} /></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-1 text-sm font-medium text-ink">Level<select name="level" defaultValue={a?.level ?? "school"} className={field}>{Object.entries(LEVELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="flex flex-col gap-1 text-sm font-medium text-ink">Date<input name="achieved_on" type="date" defaultValue={a?.achieved_on ?? ""} className={field} /></label></div>
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">Description (optional)<textarea name="description" rows={3} maxLength={600} defaultValue={a?.description ?? ""} className={field} /></label>
          {own ? <label className="flex flex-col gap-1 text-sm font-medium text-ink">Evidence (optional, image or PDF)<input name="evidence" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="text-sm" /></label> : null}
          {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
          <DialogFooter><Button type="button" variant="tertiary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter></form></DialogContent></Dialog>
    </Card>
  );
}
export function PredictedGrades({ studentId, subjects, grades }: { studentId: string; subjects: string[]; grades: Record<string, number> }) {
  const [open, setOpen] = useState(false); const { busy, error, run } = useAction();
  return (
    <div id="predicted" className="flex scroll-mt-6 flex-col gap-1.5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">IB predicted grades</span>{subjects.length ? <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Pencil aria-hidden />Edit<span className="sr-only"> predicted grades</span></Button> : null}</div>
      {Object.keys(grades).length ? <ul className="flex flex-col gap-1">{subjects.map((s) => <li key={s} className="flex justify-between gap-3 text-sm"><span className="text-ink">{s}</span><span className={grades[s] ? "font-bold text-ink" : "text-ink-secondary"}>{grades[s] ?? "Not set"}</span></li>)}</ul> : <p className="text-sm text-ink-secondary">{subjects.length ? "No predictions yet." : "Add subjects first."}</p>}
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>IB predicted grades</DialogTitle><DialogDescription>1 to 7 for each subject. Leave blank if there isn&rsquo;t one yet.</DialogDescription></DialogHeader>
        <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const r = await run(() => savePredictedGrades(studentId, Object.fromEntries(subjects.map((s) => [s, String(fd.get(s) ?? "")])))); if (!r.error) setOpen(false); }} className="flex flex-col gap-3">
          {subjects.map((s) => <label key={s} className="flex items-center justify-between gap-4 text-sm text-ink">{s}<input name={s} type="number" min={1} max={7} defaultValue={grades[s] ?? ""} className={`${field} !w-20`} /></label>)}
          {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
          <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter></form></DialogContent></Dialog></div>
  );
}
