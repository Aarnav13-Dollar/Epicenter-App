"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button, Card } from "@epicenter/ui";
import { useToast } from "@/components/shared/toast";
import { saveTemplate } from "@/lib/actions/roadmap-templates";
import { CATEGORY_LABEL, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateContent } from "@/lib/roadmap-templates";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow disabled:bg-surface-muted disabled:text-ink-secondary";
interface T { key: number; title: string; category: TemplateCategory; offset: string; description: string }
interface M { key: number; title: string; tasks: T[] }
let seq = 0; const k = () => ++seq;
const blankTask = (): T => ({ key: k(), title: "", category: "other", offset: "", description: "" });
const fromContent = (c: TemplateContent): M[] => c.milestones.map((m) => ({ key: k(), title: m.title, tasks: m.tasks.map((t) => ({ key: k(), title: t.title, category: t.category, offset: t.offset_days == null ? "" : String(t.offset_days), description: t.description ?? "" })) }));
const move = <X,>(a: X[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j]!, b[i]!]; return b; };

/** Build or edit a template. Read-only for a counsellor looking at a colleague's template. */
export function TemplateEditor({ id, initial, editable }: { id?: string; initial?: { title: string; description: string | null; content: TemplateContent }; editable: boolean }) {
  const [title, setTitle] = useState(initial?.title ?? ""); const [description, setDescription] = useState(initial?.description ?? "");
  const [ms, setMs] = useState<M[]>(() => (initial ? fromContent(initial.content) : [{ key: k(), title: "", tasks: [blankTask()] }]));
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const router = useRouter(); const toast = useToast();
  const setM = (mk: number, p: Partial<M>) => setMs((x) => x.map((m) => (m.key === mk ? { ...m, ...p } : m)));
  const setT = (mk: number, tk: number, p: Partial<T>) => setMs((x) => x.map((m) => (m.key === mk ? { ...m, tasks: m.tasks.map((t) => (t.key === tk ? { ...t, ...p } : t)) } : m)));
  const save = async () => {
    setBusy(true); setError(null);
    const content = { milestones: ms.map((m) => ({ title: m.title, tasks: m.tasks.map((t) => ({ title: t.title, category: t.category, offset_days: t.offset.trim() === "" ? null : Number(t.offset), description: t.description || null })) })) };
    const r = await saveTemplate({ id, title, description, content }).catch(() => ({ error: "Something went wrong. Please try again." } as { error: string; id?: string }));
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    toast({ text: id ? "Template saved" : "Template created" });
    if (!id && r.id) router.push(`/counsellor/roadmap-templates/${r.id}`); else router.refresh();
  };
  const ro = !editable;
  return (
    <Card data-testid="template-editor" className="flex flex-col gap-5">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">Template name<input value={title} disabled={ro} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Grade 11 UCAS starter" className={field} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">What it&rsquo;s for (optional)<input value={description} disabled={ro} maxLength={600} onChange={(e) => setDescription(e.target.value)} placeholder="Who it suits and when to use it" className={field} /></label>
      </div>
      <p className="text-xs text-ink-secondary">Due dates count in days from the day you assign the template. Leave a day blank for no due date.</p>
      <div className="flex flex-col gap-4">
        {ms.map((m, mi) => (
          <section key={m.key} aria-label={`Milestone ${mi + 1}`} className="rounded-lg border border-border-soft bg-surface-raised p-4">
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label={`Milestone ${mi + 1} name`} value={m.title} disabled={ro} maxLength={120} onChange={(e) => setM(m.key, { title: e.target.value })} placeholder="Milestone name" className={`${field} min-w-0 basis-full font-bold sm:basis-0 sm:flex-1`} />
              {editable ? <div className="ml-auto flex gap-1">
                <Button type="button" size="sm" variant="ghost" aria-label="Move milestone up" disabled={mi === 0} onClick={() => setMs((x) => move(x, mi, -1))}><ArrowUp aria-hidden /></Button>
                <Button type="button" size="sm" variant="ghost" aria-label="Move milestone down" disabled={mi === ms.length - 1} onClick={() => setMs((x) => move(x, mi, 1))}><ArrowDown aria-hidden /></Button>
                <Button type="button" size="sm" variant="ghost" aria-label="Remove milestone" disabled={ms.length === 1} onClick={() => setMs((x) => x.filter((y) => y.key !== m.key))}><Trash2 aria-hidden /></Button>
              </div> : null}
            </div>
            <ul className="mt-3 flex flex-col divide-y divide-border-soft">
              {m.tasks.map((t, ti) => (
                <li key={t.key} className="flex flex-col gap-2 py-3 md:flex-row md:items-start">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <input aria-label={`Task ${ti + 1} in milestone ${mi + 1}`} value={t.title} disabled={ro} maxLength={200} onChange={(e) => setT(m.key, t.key, { title: e.target.value })} placeholder="Task" className={field} />
                    <input aria-label={`Note for task ${ti + 1} in milestone ${mi + 1}`} value={t.description} disabled={ro} maxLength={600} onChange={(e) => setT(m.key, t.key, { description: e.target.value })} placeholder="What the student reads (optional)" className={`${field} text-xs`} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label={`Category for task ${ti + 1} in milestone ${mi + 1}`} value={t.category} disabled={ro} onChange={(e) => setT(m.key, t.key, { category: e.target.value as TemplateCategory })} className={`${field} w-auto`}>
                      {TEMPLATE_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                    </select>
                    <label className="flex items-center gap-1.5 text-xs text-ink-secondary">Due after
                      <input aria-label={`Days until task ${ti + 1} in milestone ${mi + 1} is due`} type="number" min={0} max={1000} inputMode="numeric" value={t.offset} disabled={ro} onChange={(e) => setT(m.key, t.key, { offset: e.target.value })} className={`${field} w-20`} />days</label>
                    {editable ? <Button type="button" size="sm" variant="ghost" aria-label="Remove task" onClick={() => setM(m.key, { tasks: m.tasks.filter((y) => y.key !== t.key) })}><Trash2 aria-hidden /></Button> : null}
                  </div>
                </li>
              ))}
            </ul>
            {editable ? <Button type="button" size="sm" variant="tertiary" className="mt-2" onClick={() => setM(m.key, { tasks: [...m.tasks, blankTask()] })}><Plus aria-hidden />Add task</Button> : null}
          </section>
        ))}
      </div>
      {editable ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border-soft pt-4">
          <Button type="button" variant="tertiary" onClick={() => setMs((x) => [...x, { key: k(), title: "", tasks: [blankTask()] }])}><Plus aria-hidden />Add milestone</Button>
          <Button type="button" className="ml-auto" disabled={busy} onClick={save}>{busy ? "Saving…" : id ? "Save changes" : "Create template"}</Button>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
    </Card>
  );
}
