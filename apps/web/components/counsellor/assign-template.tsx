"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { useToast } from "@/components/shared/toast";
import { assignTemplate, previewAssignment, type PreviewState } from "@/lib/actions/roadmap-templates";
import { filterPool, type PoolStudent } from "@/lib/roadmap-templates";

const field = "rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const uniq = <X,>(xs: X[]) => [...new Set(xs)];

/** "Assign to students": choose, preview (who, and who already has overlapping tasks), then confirm. */
export function AssignTemplate({ templateId, templateTitle, pool, today, isHead }: { templateId: string; templateTitle: string; pool: PoolStudent[]; today: string; isHead: boolean }) {
  const [open, setOpen] = useState(false); const [step, setStep] = useState<"choose" | "preview">("choose");
  const [grade, setGrade] = useState(""); const [section, setSection] = useState(""); const [klass, setKlass] = useState(""); const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set()); const [preview, setPreview] = useState<PreviewState | null>(null);
  const [skip, setSkip] = useState(true); const [start, setStart] = useState(today);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const router = useRouter(); const toast = useToast();
  const shown = useMemo(() => filterPool(pool, { grade: grade ? Number(grade) : null, section: section || null, classYear: klass ? Number(klass) : null, q }), [pool, grade, section, klass, q]);
  const grades = uniq(pool.map((s) => s.grade).filter((g): g is number => g != null)).sort((a, b) => a - b);
  const sections = uniq(pool.map((s) => s.section).filter((s): s is string => Boolean(s))).sort();
  const classes = uniq(pool.map((s) => s.classYear).filter((c): c is number => c != null)).sort();
  const allShown = shown.length > 0 && shown.every((s) => picked.has(s.id));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const reset = () => { setStep("choose"); setPreview(null); setError(null); };

  const doPreview = async () => {
    setBusy(true); setError(null);
    const r = await previewAssignment(templateId, [...picked]).catch(() => ({ error: "Something went wrong. Please try again." }) as PreviewState);
    setBusy(false); if (r.error) { setError(r.error); return; }
    setPreview(r); setStep("preview");
  };
  const confirm = async () => {
    setBusy(true); setError(null);
    const r = await assignTemplate(templateId, (preview?.students ?? []).map((s) => s.id), { skipOverlaps: skip, start }).catch(() => ({ error: "Something went wrong. Please try again." }));
    setBusy(false); if (r.error) { setError(r.error); return; }
    const n = "students" in r ? r.students ?? 0 : 0;
    toast({ text: `${templateTitle} assigned to ${n} ${n === 1 ? "student" : "students"}. You can undo it for 24 hours.`, href: "/counsellor/roadmap-templates#recent", cta: "Recent assignments" });
    setOpen(false); setPicked(new Set()); reset(); router.refresh();
  };
  const withOverlap = (preview?.students ?? []).filter((s) => s.overlaps.length);

  return (
    <>
      <Button onClick={() => { reset(); setOpen(true); }}><Users aria-hidden />Assign to students</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent strength={step === "preview" ? "strong" : "light"} className="bg-glass-heavy sm:max-w-2xl">
          {step === "choose" ? (
            <>
              <DialogHeader>
                <DialogTitle>Assign &ldquo;{templateTitle}&rdquo;</DialogTitle>
                <DialogDescription>Each student gets their own copy, which you can then edit on their roadmap. {isHead ? "You can assign to any student." : "You can assign to students on your caseload."}</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-secondary">Grade<select value={grade} onChange={(e) => setGrade(e.target.value)} className={field}><option value="">All</option>{grades.map((g) => <option key={g} value={g}>Grade {g}</option>)}</select></label>
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-secondary">Section<select value={section} onChange={(e) => setSection(e.target.value)} className={field}><option value="">All</option>{sections.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-secondary">Class<select value={klass} onChange={(e) => setKlass(e.target.value)} className={field}><option value="">All</option>{classes.map((c) => <option key={c} value={c}>Class of {c}</option>)}</select></label>
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-secondary">Name<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={field} /></label>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 text-ink"><input type="checkbox" className="size-4 accent-yellow" checked={allShown} disabled={!shown.length} onChange={() => setPicked((p) => { const n = new Set(p); for (const s of shown) { if (allShown) n.delete(s.id); else n.add(s.id); } return n; })} />Select all shown ({shown.length})</label>
                <span className="text-ink-secondary" aria-live="polite">{picked.size} chosen</span>
              </div>
              <ul className="max-h-72 overflow-y-auto rounded-md border border-border-soft bg-surface-raised" aria-label="Students">
                {shown.length === 0 ? <li className="p-3 text-sm text-ink-secondary">No students match these filters.</li> : shown.map((s) => (
                  <li key={s.id} className="border-b border-border-soft last:border-0">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-surface-muted">
                      <input type="checkbox" className="size-4 accent-yellow" checked={picked.has(s.id)} onChange={() => toggle(s.id)} aria-label={s.name} />
                      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3"><span className="min-w-0 truncate text-ink sm:flex-1">{s.name}</span>
                      <span className="text-xs text-ink-secondary sm:shrink-0">{[s.grade ? `Grade ${s.grade}` : null, s.section ? `Section ${s.section}` : null, s.classYear ? `Class of ${s.classYear}` : null].filter(Boolean).join(" · ")}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-ink-secondary">Grade and section come from this school year&rsquo;s enrolment. Class is the year a student finishes Grade 12.</p>
              {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
              <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy || picked.size === 0} onClick={doPreview}>{busy ? "Checking…" : "Preview"}</Button></DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Give this roadmap to {preview?.students?.length ?? 0} {preview?.students?.length === 1 ? "student" : "students"}?</DialogTitle>
                <DialogDescription>{preview?.tasksEach ?? 0} tasks each, all &ldquo;Not started&rdquo;. Every task still needs your confirmation when a student marks it done. You can undo this for 24 hours.</DialogDescription>
              </DialogHeader>
              <div data-testid="assign-preview" className="flex flex-col gap-3 text-sm">
                {preview?.outside?.length ? <p role="alert" className="text-error-ink">{preview.outside.length} chosen {preview.outside.length === 1 ? "student isn't" : "students aren't"} on your caseload and will be left out.</p> : null}
                {withOverlap.length ? (
                  <div className="rounded-md border border-border-soft bg-surface-raised p-3">
                    <p className="font-semibold text-ink">{withOverlap.length} {withOverlap.length === 1 ? "student already has" : "students already have"} overlapping tasks</p>
                    <ul className="mt-2 flex flex-col gap-1 text-ink-secondary">{withOverlap.map((s) => <li key={s.id}><span className="text-ink">{s.name}</span>: {s.overlaps.map((o) => o.title).join("; ")}</li>)}</ul>
                    <label className="mt-3 flex items-center gap-2 text-ink"><input type="checkbox" className="size-4 accent-yellow" checked={skip} onChange={(e) => setSkip(e.target.checked)} />Leave out the tasks they already have</label>
                  </div>
                ) : <p className="text-ink-secondary">None of them already has any of these tasks.</p>}
                <label className="flex w-fit flex-col gap-1 text-xs font-medium text-ink-secondary">Count due dates from<input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} /></label>
                <details className="text-ink-secondary"><summary className="w-fit cursor-pointer underline underline-offset-2">Who gets it</summary><p className="mt-1">{(preview?.students ?? []).map((s) => s.name).join(", ")}</p></details>
              </div>
              {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
              <DialogFooter><Button variant="tertiary" disabled={busy} onClick={() => setStep("choose")}>Back</Button><Button disabled={busy || !preview?.students?.length} onClick={confirm}>{busy ? "Assigning…" : "Assign roadmap"}</Button></DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
