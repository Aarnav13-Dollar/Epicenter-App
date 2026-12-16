"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ScanText, Trash2 } from "lucide-react";
import { AiBadge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { confirmGrades, discardDraft, readGrades } from "@/lib/actions/documents";
import type { YearOption } from "@/lib/documents-load";
import type { Conflict, DraftRow, GradeLevel } from "@/lib/transcript-parse";
import { useToast } from "@/components/shared/toast";
import { field } from "./upload-document";

const LEVELS: (GradeLevel | "")[] = ["", "HL", "SL", "Core", "Other"];
const cell = "w-full rounded-md border border-border-soft bg-surface-raised px-2 py-1.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

/**
 * "Read grades from this". The read is a draft: the person checks and edits
 * every row, chooses the school year, then confirms. Only the confirm writes
 * grades, and an LMS grade is never replaced.
 */
export function ReadGrades({ documentId, title, years }: { documentId: string; title: string; years: YearOption[] }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"reading" | "review" | "done">("reading");
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [method, setMethod] = useState<"text" | "ai" | "none">("none");
  const [note, setNote] = useState<string | null>(null);
  const [yearId, setYearId] = useState<string>(years.find((y) => y.is_current)?.id ?? years[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ saved: number; conflicts: Conflict[] } | null>(null);
  const running = useRef(false);
  const router = useRouter();
  const [, start] = useTransition();
  const toast = useToast();

  async function begin() {
    setOpen(true); setPhase("reading"); setError(null); setResult(null);
    const r = await readGrades(documentId).catch(() => ({ error: "Something went wrong. Please try again." }) as Awaited<ReturnType<typeof readGrades>>);
    if (r.error || !r.draftId) { setError(r.error ?? "Something went wrong."); setPhase("review"); setRows([]); return; }
    setDraftId(r.draftId); setMethod(r.method ?? "none"); setNote(r.note ?? null);
    setRows(r.rows?.length ? r.rows : [{ subject: "", level: null, grade: "", term: "Final" }]);
    const match = r.yearLabel ? years.find((y) => y.label === r.yearLabel) : undefined;
    if (match) setYearId(match.id);
    setPhase("review");
  }
  function close(next: boolean) {
    if (!next && phase === "review" && draftId) void discardDraft(draftId);
    setOpen(next);
    if (!next) setDraftId(null);
  }
  async function confirm() {
    if (running.current || !draftId) return;
    const filled = rows.filter((r) => r.subject.trim() && r.grade.trim());
    if (!filled.length) return setError("Add at least one subject and grade.");
    running.current = true; setBusy(true); setError(null);
    const r = await confirmGrades(draftId, filled, yearId).catch(() => ({ error: "Something went wrong. Please try again." }));
    running.current = false; setBusy(false);
    if (r.error) return setError(r.error);
    const res = r as { saved?: number; conflicts?: Conflict[] };
    setResult({ saved: res.saved ?? 0, conflicts: res.conflicts ?? [] });
    setPhase("done"); setDraftId(null);
    toast({ text: `${res.saved ?? 0} grades saved` });
    start(() => router.refresh());
  }
  const set = (i: number, patch: Partial<DraftRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <>
      <Button size="sm" variant="secondary" onClick={begin}><ScanText aria-hidden />Read grades from this<span className="sr-only">: {title}</span></Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent strength="strong" className="max-h-[calc(100dvh-2rem)] w-[min(760px,calc(100vw-2rem))] overflow-y-auto bg-glass-heavy">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Check the grades</DialogTitle>
              {method === "ai" && phase !== "reading" ? <AiBadge label="AI-assisted" /> : null}
            </div>
            <DialogDescription>
              {phase === "reading" ? `Reading “${title}”…` : phase === "done" ? `From “${title}”.` : "Nothing is saved until you confirm. Correct anything that was read wrongly, and remove rows that aren't grades."}
            </DialogDescription>
          </DialogHeader>

          {phase === "reading" ? <p className="py-6 text-sm text-ink-secondary" role="status">Reading the document…</p> : null}

          {phase === "review" ? (
            <div className="flex flex-col gap-4">
              {method === "ai" ? <p className="rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-sm text-ink">This file is a scan, so the grades were read by AI. Check every row against the document.</p> : null}
              {method === "text" ? <p className="text-sm text-ink-secondary">Read from the document&rsquo;s text.</p> : null}
              {note ? <p className="rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-sm text-ink">{note}</p> : null}
              <label className="flex max-w-xs flex-col gap-1 text-sm font-medium text-ink">School year
                <select value={yearId} onChange={(e) => setYearId(e.target.value)} className={field}>
                  {years.map((y) => <option key={y.id} value={y.id}>{y.label}{y.is_current ? " (this year)" : ""}</option>)}
                </select>
              </label>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-left text-sm">
                  <thead><tr className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary"><th className="w-[40%] pb-1 font-semibold">Subject</th><th className="pb-1 font-semibold">Level</th><th className="pb-1 font-semibold">Grade</th><th className="pb-1 font-semibold">Term</th><th className="pb-1"><span className="sr-only">Remove</span></th></tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td className="pr-2"><input aria-label={`Subject, row ${i + 1}`} value={r.subject} maxLength={80} onChange={(e) => set(i, { subject: e.target.value })} className={cell} /></td>
                        <td className="pr-2"><select aria-label={`Level, row ${i + 1}`} value={r.level ?? ""} onChange={(e) => set(i, { level: (e.target.value || null) as GradeLevel | null })} className={cell}>{LEVELS.map((l) => <option key={l} value={l}>{l || "None"}</option>)}</select></td>
                        <td className="pr-2"><input aria-label={`Grade, row ${i + 1}`} value={r.grade} maxLength={12} onChange={(e) => set(i, { grade: e.target.value })} className={`${cell} w-20`} /></td>
                        <td className="pr-2"><input aria-label={`Term, row ${i + 1}`} value={r.term} maxLength={40} onChange={(e) => set(i, { term: e.target.value })} className={cell} /></td>
                        <td><Button type="button" size="icon" variant="ghost" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}><Trash2 aria-hidden /><span className="sr-only">Remove row {i + 1}</span></Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div><Button type="button" size="sm" variant="tertiary" onClick={() => setRows((rs) => [...rs, { subject: "", level: null, grade: "", term: rs.at(-1)?.term ?? "Final" }])}><Plus aria-hidden />Add a row</Button></div>
              <p className="text-xs text-ink-secondary">Grades synced from the school system (LMS) always win. If a row clashes with one, the LMS grade is kept and the clash is shown.</p>
            </div>
          ) : null}

          {phase === "done" && result ? (
            <div className="flex flex-col gap-3" data-testid="grades-result">
              <p className="text-sm text-ink"><strong>{result.saved}</strong> {result.saved === 1 ? "grade" : "grades"} saved, linked to this document.</p>
              {result.conflicts.length ? (
                <div className="rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm text-ink">
                  <p className="font-semibold">Kept the school system&rsquo;s grade for:</p>
                  <ul className="mt-1 list-disc pl-5">{result.conflicts.map((c) => <li key={`${c.row.subject}${c.row.term}`}>{c.row.subject}{c.row.level ? ` ${c.row.level}` : ""}, {c.row.term}: the document says {c.row.grade}, the LMS says {c.lms.grade}</li>)}</ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? <p role="alert" className="mt-3 text-sm text-error-ink">{error}</p> : null}
          <DialogFooter className="mt-4">
            {phase === "review" && draftId ? (
              <>
                <Button type="button" variant="tertiary" onClick={() => close(false)}>Discard</Button>
                <Button type="button" onClick={confirm} disabled={busy}>{busy ? "Saving…" : "Confirm and save grades"}</Button>
              </>
            ) : <Button type="button" variant="tertiary" onClick={() => close(false)}>Close</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
