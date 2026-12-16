"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, BookmarkPlus, Undo2 } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { useToast } from "@/components/shared/toast";
import { archiveTemplate, saveRoadmapAsTemplate, undoAssignment, type UndoState } from "@/lib/actions/roadmap-templates";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const fail = { error: "Something went wrong. Please try again." };

export function ArchiveTemplate({ id, archived }: { id: string; archived: boolean }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const router = useRouter(); const toast = useToast();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button variant="tertiary" size="sm" disabled={busy} onClick={async () => {
        setBusy(true); setError(null); const r = await archiveTemplate(id, !archived).catch(() => fail); setBusy(false);
        if (r.error) setError(r.error); else { toast({ text: archived ? "Template restored" : "Template archived. Roadmaps already given out are unchanged." }); router.refresh(); }
      }}>{archived ? <><ArchiveRestore aria-hidden />Restore</> : <><Archive aria-hidden />Archive</>}</Button>
      {error ? <span role="alert" className="text-xs text-error-ink">{error}</span> : null}
    </span>
  );
}

/** Undo a batch within 24 hours. A stronger centred modal (Doctrine §23): it removes tasks from several roadmaps. */
export function UndoAssignment({ id, title, students, names }: { id: string; title: string; students: number; names: Record<string, string> }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<UndoState | null>(null); const router = useRouter();
  return (
    <>
      <Button variant="tertiary" size="sm" onClick={() => { setDone(null); setError(null); setOpen(true); }}><Undo2 aria-hidden />Undo</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && done) router.refresh(); }}>
        <DialogContent strength="strong" className="bg-glass-heavy">
          {done ? (
            <>
              <DialogHeader><DialogTitle>Undone</DialogTitle><DialogDescription>{done.removed} {done.removed === 1 ? "task was" : "tasks were"} removed.</DialogDescription></DialogHeader>
              {done.kept?.length ? (
                <div data-testid="undo-kept" className="text-sm">
                  <p className="font-semibold text-ink">Kept, because the student has already started or submitted {done.kept.length === 1 ? "it" : "them"}:</p>
                  <ul className="mt-1 list-disc pl-5 text-ink-secondary">{done.kept.map((k) => <li key={k.task_id}>{names[k.student_id] ?? "A student"}: {k.title}</li>)}</ul>
                </div>
              ) : null}
              <DialogFooter><Button onClick={() => { setOpen(false); router.refresh(); }}>Done</Button></DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Undo &ldquo;{title}&rdquo; for {students} {students === 1 ? "student" : "students"}?</DialogTitle>
                <DialogDescription>This removes the tasks it added. Any task a student has already started or submitted stays on their roadmap, and you&rsquo;ll see which.</DialogDescription>
              </DialogHeader>
              {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
              <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Keep it</Button><Button disabled={busy} onClick={async () => {
                setBusy(true); setError(null); const r = await undoAssignment(id).catch(() => fail as UndoState); setBusy(false);
                if (r.error) setError(r.error); else setDone(r);
              }}>{busy ? "Undoing…" : "Undo assignment"}</Button></DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** On a student's roadmap: keep this plan as a template for the team. */
export function SaveAsTemplate({ studentId, suggested }: { studentId: string; suggested: string }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState(suggested); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const router = useRouter(); const toast = useToast();
  return (
    <>
      <Button size="sm" variant="tertiary" onClick={() => setOpen(true)}><BookmarkPlus aria-hidden />Save as template</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-glass-heavy">
          <DialogHeader><DialogTitle>Save this roadmap as a template</DialogTitle><DialogDescription>Copies the milestones, tasks, categories and notes. Due dates become days from the day it&rsquo;s assigned. Status and evidence are never copied. The whole counselling team can use it.</DialogDescription></DialogHeader>
          <form className="flex flex-col gap-3" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true); setError(null); const r = await saveRoadmapAsTemplate(studentId, name).catch(() => fail as { error?: string; id?: string }); setBusy(false);
            if (r.error) { setError(r.error); return; }
            setOpen(false); toast({ text: "Saved as a template", href: `/counsellor/roadmap-templates/${r.id}`, cta: "Open it" }); router.refresh();
          }}>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">Template name<input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={field} /></label>
            {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
            <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy || name.trim().length < 2}>{busy ? "Saving…" : "Save template"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
