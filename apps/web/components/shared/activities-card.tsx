"use client";

import { useState } from "react";
import { Eye, EyeOff, Paperclip, Pencil, Plus, Route, Trash2 } from "lucide-react";
import { Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { deleteActivity, saveActivity, setActivityHidden } from "@/lib/actions/activities";
import { activityWhen, KINDS, type Activity } from "@/lib/activities";
import { useAction } from "@/components/opportunities/opportunity-controls";

export type TaskLink = { href: string; evidence: string | null };
type Doc = { id: string; title: string; category: string | null };
type Year = { id: string; label: string; is_current: boolean };

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const label = "flex flex-col gap-1 text-sm font-medium text-ink";
const chip = "inline-flex items-center gap-1 rounded-pill border border-border-soft bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink";

/**
 * Activities on My Profile and the counsellor's Overview (Stage 16 B). A student
 * adds and edits their own; an entry from confirmed roadmap work is the
 * counsellor's to edit, and the student can only hide it. The database enforces
 * both rules; the buttons only follow them.
 */
export function ActivitiesCard({ studentId, own, items, links, documents, years }: {
  studentId: string; own: boolean; items: Activity[]; links: Record<string, TaskLink>; documents: Doc[] | null; years: Year[];
}) {
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const { busy, error, run } = useAction();
  const a = editing === "new" ? null : editing;
  const docTitle = new Map((documents ?? []).map((d) => [d.id, d.title]));
  const current = years.find((y) => y.is_current)?.id ?? "";
  const yearLabel = new Map(years.map((y) => [y.id, y.label]));
  return (
    <Card id="activities" className="scroll-mt-6">
      <div className="flex items-start justify-between gap-3">
        <div><CardTitle>Activities</CardTitle><CardDescription>{own ? "What you do outside class. Confirmed roadmap work is added for you." : "Activities, roles and time. Confirmed roadmap work is added automatically."}</CardDescription></div>
        <Button size="sm" variant="tertiary" onClick={() => setEditing("new")}><Plus aria-hidden />Add<span className="sr-only"> an activity</span></Button>
      </div>
      {items.length ? (
        <ul className="mt-4 flex flex-col divide-y divide-border-soft">
          {items.map((x) => {
            const fromTask = x.source === "task"; const link = x.source_task_id ? links[x.source_task_id] : undefined;
            const canEdit = !own || !fromTask;
            const meta = [KINDS[x.kind], [x.role, x.organisation].filter(Boolean).join(", "), activityWhen(x), x.academic_year_id && yearLabel.get(x.academic_year_id) !== yearLabel.get(current) ? yearLabel.get(x.academic_year_id) : null].filter(Boolean).join(" · ");
            return (
              <li key={x.id} data-testid="activity-row" className={`flex items-start gap-3 py-3 first:pt-0 last:pb-0 ${x.hidden_by_student ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{x.title}</p>
                  <p className="text-sm text-ink-secondary">{meta}</p>
                  {x.description ? <p className="mt-0.5 text-sm text-ink">{x.description}</p> : null}
                  {fromTask || x.hidden_by_student || (x.evidence_document_id && docTitle.has(x.evidence_document_id)) ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {fromTask && link ? <a href={link.href} className={`${chip} underline-offset-4 hover:underline`}><Route aria-hidden className="size-3" />From confirmed roadmap work</a> : fromTask ? <span className={chip}><Route aria-hidden className="size-3" />From confirmed roadmap work</span> : null}
                      {link?.evidence ? <a href={link.evidence} target="_blank" rel="noreferrer" className="text-xs font-semibold text-ink underline underline-offset-4">View evidence</a> : null}
                      {x.evidence_document_id && docTitle.has(x.evidence_document_id) ? <span className={chip}><Paperclip aria-hidden className="size-3" />{docTitle.get(x.evidence_document_id)}</span> : null}
                      {x.hidden_by_student ? <span className={chip}><EyeOff aria-hidden className="size-3" />{own ? "Hidden from your profile" : "Hidden by the student"}</span> : null}
                    </div>
                  ) : null}
                </div>
                {own && fromTask ? (
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={`${x.hidden_by_student ? "Show" : "Hide"} ${x.title}`} onClick={() => run(() => setActivityHidden(x.id, !x.hidden_by_student))}>{x.hidden_by_student ? <Eye aria-hidden /> : <EyeOff aria-hidden />}</Button>
                ) : null}
                {canEdit ? <>
                  <Button size="sm" variant="ghost" aria-label={`Edit ${x.title}`} onClick={() => setEditing(x)}><Pencil aria-hidden /></Button>
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={`Remove ${x.title}`} onClick={() => run(() => deleteActivity(studentId, x.id))}><Trash2 aria-hidden /></Button>
                </> : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 text-sm text-ink-secondary">Nothing added yet.</p>}
      {error && editing === null ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}
      <Dialog open={editing !== null} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto bg-glass-heavy">
          <DialogHeader><DialogTitle>{a ? "Edit activity" : "Add an activity"}</DialogTitle><DialogDescription>Your university matches and profile update as soon as you save.</DialogDescription></DialogHeader>
          <form key={a?.id ?? "new"} onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const r = await run(() => saveActivity(studentId, a?.id ?? null, fd)); if (!r.error) setEditing(null); }} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>Type<select name="kind" defaultValue={a?.kind ?? "activity"} className={field}>{Object.entries(KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className={label}>School year<select name="academic_year_id" defaultValue={a?.academic_year_id ?? current} className={field}>{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></label>
            </div>
            <label className={label}>Name<input name="title" required minLength={2} maxLength={160} defaultValue={a?.title} placeholder="e.g. Model UN, research paper on trade" className={field} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>Role (optional)<input name="role" maxLength={120} defaultValue={a?.role ?? ""} placeholder="e.g. Head delegate" className={field} /></label>
              <label className={label}>Organisation (optional)<input name="organisation" maxLength={160} defaultValue={a?.organisation ?? ""} className={field} /></label>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <label className={label}>Started<input name="start_date" type="date" defaultValue={a?.start_date ?? ""} className={field} /></label>
              <label className={label}>Ended<input name="end_date" type="date" defaultValue={a?.end_date ?? ""} className={field} /></label>
              <label className={`${label} col-span-2 sm:col-span-1`}>Hours per week<input name="hours_per_week" type="number" min={0} max={80} step={0.5} defaultValue={a?.hours_per_week ?? ""} className={field} /></label>
            </div>
            <label className={label}>What you did (optional)<textarea name="description" rows={3} maxLength={1500} defaultValue={a?.description ?? ""} className={field} /></label>
            {documents && documents.length ? (
              <label className={label}>Evidence from Documents (optional)<select name="evidence_document_id" defaultValue={a?.evidence_document_id ?? ""} className={field}><option value="">None</option>{documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></label>
            ) : a?.evidence_document_id ? <input type="hidden" name="evidence_document_id" value={a.evidence_document_id} /> : null}
            {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
            <DialogFooter><Button type="button" variant="tertiary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
