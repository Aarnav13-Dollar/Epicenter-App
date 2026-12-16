"use client";

import { useEffect, useState } from "react";
import {
  Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@epicenter/ui";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import { commitRollover, previewRollover, type RolloverState } from "@/lib/actions/academic-year";
import { describePreview, totalMoving } from "@/lib/academic-year";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

// Dry run first, then a strong centred confirmation (Doctrine §23: high impact,
// touches every student). Nothing is written until "Start <year>" is pressed.
export function YearRollover({ current, suggested }: { current: string; suggested: { label: string; start: string; end: string } }) {
  const [values, setValues] = useState(suggested);
  const [preview, previewAction, previewing] = useSafeActionState<RolloverState>(previewRollover, {});
  const [result, commitAction, committing] = useSafeActionState<RolloverState>(commitRollover, {});
  const [open, setOpen] = useState(false);
  useEffect(() => { if (preview.preview) setOpen(true); }, [preview]);
  useEffect(() => { if (result.doneAt) setOpen(false); }, [result.doneAt]);

  const hidden = (
    <>
      <input type="hidden" name="label" value={values.label} />
      <input type="hidden" name="start" value={values.start} />
      <input type="hidden" name="end" value={values.end} />
    </>
  );
  const p = preview.preview;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Start a new academic year</CardTitle>
        <CardDescription>
          The current year is {current}. Starting the next one moves every student up a grade, archives Grade 12 leavers to the Graduates Archive and closes {current}.
          Past years stay readable on each student&rsquo;s Journey. You&rsquo;ll see exactly what will change before anything is saved.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {result.doneAt && result.preview ? (
          <p role="status" className="rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-sm text-ink">
            {result.preview.to} has started. {totalMoving(result.preview)} students moved.
          </p>
        ) : null}
        <form action={previewAction} className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            New year
            <input name="label" className={field} value={values.label} onChange={(e) => setValues({ ...values, label: e.target.value })} required />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Starts
            <input name="start" type="date" className={field} value={values.start} onChange={(e) => setValues({ ...values, start: e.target.value })} required />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Ends
            <input name="end" type="date" className={field} value={values.end} onChange={(e) => setValues({ ...values, end: e.target.value })} required />
          </label>
          {preview.error ? <p role="alert" className="text-sm text-error-ink sm:col-span-3">{preview.error}</p> : null}
          <div className="sm:col-span-3">
            <Button type="submit" variant="secondary" disabled={previewing}>{previewing ? "Checking…" : "Preview changes"}</Button>
          </div>
        </form>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start {p?.to ?? values.label}?</DialogTitle>
            <DialogDescription>
              This is a preview. Nothing has changed yet. Starting the year can&rsquo;t be undone from here.
            </DialogDescription>
          </DialogHeader>
          {p ? (
            <div className="flex flex-col gap-3 text-sm text-ink">
              <ul className="flex list-disc flex-col gap-1 pl-5" data-testid="rollover-preview">
                {describePreview(p).map((l) => <li key={l}>{l}</li>)}
              </ul>
              {p.leavers.length ? (
                <details className="rounded-md border border-border-soft px-3 py-2">
                  <summary className="cursor-pointer font-medium">Graduating students ({p.leavers.length})</summary>
                  <p className="mt-2 text-ink-secondary">{p.leavers.map((l) => l.name).join(", ")}</p>
                </details>
              ) : null}
            </div>
          ) : null}
          {result.error ? <p role="alert" className="text-sm text-error-ink">{result.error}</p> : null}
          <form action={commitAction}>
            {hidden}
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setOpen(false)} disabled={committing}>Cancel</Button>
              <Button type="submit" disabled={committing || !p}>{committing ? "Starting…" : `Start ${p?.to ?? values.label}`}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
