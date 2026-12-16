"use client";

import { useState } from "react";
import { Check, CircleDashed, Download, Eye, FileImage, FileText, History, Lock } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, cn } from "@epicenter/ui";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { markDocumentsSeen, setFamilyRelease } from "@/lib/actions/documents";
import { checklist, formatSize, groupByCategory, RELEASABLE, type DocumentCategory } from "@/lib/documents";
import type { LoadedDocument, YearOption } from "@/lib/documents-load";
import { fmtDate } from "@/lib/opportunity-view";
import { UploadDocument } from "./upload-document";
import { ReadGrades } from "./transcript-draft";

export type Audience = "student" | "staff" | "parent";

const icon = (mime: string) => (mime.startsWith("image/") ? FileImage : FileText);
const link = "inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow";

function HistoryTrigger({ doc, onOpenFile }: { doc: LoadedDocument; onOpenFile: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><History aria-hidden />History<span className="sr-only">: {doc.title}</span></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-glass-heavy">
          <DialogHeader><DialogTitle>{doc.title}</DialogTitle><DialogDescription>Every version is kept. The newest is on top.</DialogDescription></DialogHeader>
          <ol className="flex flex-col divide-y divide-border-soft">
            {doc.versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <span className="min-w-0 flex-1 text-ink">Version {v.version}{v.version === doc.current_version ? " (current)" : ""}
                  <span className="block text-xs text-ink-secondary">{fmtDate(v.uploaded_at)}{v.uploader ? ` · ${v.uploader}` : ""} · {formatSize(v.size_bytes)}</span></span>
                {v.viewUrl ? <a href={v.viewUrl} target="_blank" rel="noreferrer" onClick={onOpenFile} className={link}><Eye className="size-4" aria-hidden />View<span className="sr-only"> version {v.version}</span></a> : null}
                {v.downloadUrl ? <a href={v.downloadUrl} onClick={onOpenFile} className={link}><Download className="size-4" aria-hidden />Download<span className="sr-only"> version {v.version}</span></a> : null}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DocRow({ doc, studentId, audience, years }: { doc: LoadedDocument; studentId: string; audience: Audience; years: YearOption[] }) {
  const [dismissed, setDismissed] = useState(false);
  const fresh = doc.isNew && !dismissed;
  const cur = doc.versions[0];
  const Icon = icon(cur?.mime_type ?? "");
  const seen = () => { if (audience === "staff" && fresh) { setDismissed(true); void markDocumentsSeen(studentId, [doc.id]); } };
  const canEdit = audience !== "parent";
  return (
    <li id={`doc-${doc.id}`} className="flex scroll-mt-24 flex-col gap-2 py-3 first:pt-0 last:pb-0" data-testid="document-row">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border border-border-soft bg-surface-raised"><Icon className="size-4 text-ink" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
            <span className="break-words">{doc.title}</span>
            {fresh ? <span className="rounded-pill bg-yellow px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink" data-testid="new-badge">New</span> : null}
            {doc.confidential ? <span className="inline-flex items-center gap-1 rounded-pill border border-border-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-secondary"><Lock className="size-3" aria-hidden />Team only</span> : null}
          </p>
          <p className="text-xs text-ink-secondary">
            {cur ? `${fmtDate(cur.uploaded_at)}${cur.uploader ? ` · ${cur.uploader}` : ""} · ${formatSize(cur.size_bytes)}` : null}
            {doc.current_version > 1 ? ` · version ${doc.current_version}` : ""}
            {doc.gradesSaved ? ` · ${doc.gradesSaved} ${doc.gradesSaved === 1 ? "grade" : "grades"} saved from this` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 sm:pl-12">
        {cur?.viewUrl ? <a href={cur.viewUrl} target="_blank" rel="noreferrer" onClick={seen} className={link}><Eye className="size-4" aria-hidden />View<span className="sr-only"> {doc.title}</span></a> : null}
        {cur?.downloadUrl ? <a href={cur.downloadUrl} onClick={seen} className={link}><Download className="size-4" aria-hidden />Download<span className="sr-only"> {doc.title}</span></a> : null}
        {doc.versions.length > 1 ? <HistoryTrigger doc={doc} onOpenFile={seen} /> : null}
        {canEdit ? <UploadDocument studentId={studentId} mode={{ kind: "replace", documentId: doc.id, title: doc.title, category: doc.category }} staff={audience === "staff"} /> : null}
        {canEdit && doc.category === "transcripts" ? <ReadGrades documentId={doc.id} title={doc.title} years={years} /> : null}
      </div>
    </li>
  );
}

function ReleaseToggle({ studentId, category, on: initial }: { studentId: string; category: DocumentCategory; on: boolean }) {
  const { busy, error, run } = useAction();
  const [on, setOn] = useState(initial);
  return (
    <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
      <input type="checkbox" className="size-4 accent-yellow" disabled={busy} checked={on} onChange={async (e) => { const next = e.target.checked; setOn(next); const r = await run(() => setFamilyRelease(studentId, category, next)); if (r.error) setOn(!next); }} />
      Family can see
      {error ? <span role="alert" className="text-error-ink">{error}</span> : null}
    </label>
  );
}

export function DocumentChecklist({ docs }: { docs: LoadedDocument[] }) {
  const items = checklist(docs);
  const missing = items.filter((i) => i.missing).length;
  return (
    <Card className="p-5" data-testid="documents-checklist">
      <h2 className="text-base font-bold text-ink">On file</h2>
      <p className="mt-0.5 text-sm text-ink-secondary">{missing ? `${missing} of ${items.length} kinds of document still missing.` : "Every kind of document is on file."}</p>
      <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((i) => (
          <li key={i.category} className="flex items-center gap-2 text-sm">
            {i.missing ? <CircleDashed className="size-4 text-ink-tertiary" aria-hidden /> : <Check className="size-4 text-ink" aria-hidden />}
            <span className={cn("flex-1", i.missing ? "text-ink-secondary" : "text-ink")}>{i.label}</span>
            <span className={cn("text-xs", i.missing ? "font-semibold text-ink" : "text-ink-secondary")}>{i.missing ? "Missing" : `${i.count} on file`}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** One board for all three audiences; RLS has already decided which rows arrive. */
export function DocumentsBoard({ studentId, docs, audience, releases = [], years = [] }: { studentId: string; docs: LoadedDocument[]; audience: Audience; releases?: DocumentCategory[]; years?: YearOption[] }) {
  const groups = groupByCategory(docs).filter((g) => audience !== "parent" || g.docs.length);
  const newCount = docs.filter((d) => d.isNew).length;
  const { busy, run } = useAction();
  return (
    <div className="flex flex-col gap-4">
      {audience === "staff" && newCount ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft bg-surface-raised px-4 py-2.5 text-sm text-ink">
          <span><strong>{newCount}</strong> new {newCount === 1 ? "upload" : "uploads"} since you last looked.</span>
          <Button size="sm" variant="tertiary" disabled={busy} onClick={() => run(() => markDocumentsSeen(studentId, docs.filter((d) => d.isNew).map((d) => d.id)))}>Mark all as seen</Button>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <Card key={g.category} className="flex flex-col p-5" data-testid={`category-${g.category}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-ink">{g.label}</h3>
                {g.category === "recommendations" && audience !== "parent" ? <p className="mt-0.5 text-xs text-ink-secondary">{audience === "staff" ? "Letters you upload are seen only by the counselling team." : "Letters your counsellor uploads stay confidential."} Never shared with family.</p> : null}
                {audience === "student" && RELEASABLE.includes(g.category) && releases.includes(g.category) ? <p className="mt-0.5 text-xs text-ink-secondary">Your family can see these.</p> : null}
              </div>
              <p className="shrink-0 text-right"><span className="text-2xl font-bold tabular-nums text-ink">{String(g.docs.length).padStart(2, "0")}</span><span className="ml-1 text-xs text-ink-secondary">{g.docs.length === 1 ? "file" : "files"}</span></p>
            </div>
            {g.docs.length ? (
              <ul className="mt-4 flex flex-col divide-y divide-border-soft">{g.docs.map((d) => <DocRow key={d.id} doc={d} studentId={studentId} audience={audience} years={years} />)}</ul>
            ) : <p className="mt-4 text-sm text-ink-secondary">Nothing here yet.</p>}
            {audience !== "parent" ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
                <UploadDocument studentId={studentId} mode={{ kind: "new", category: g.category }} staff={audience === "staff"} trigger="small" />
                {audience === "staff" && RELEASABLE.includes(g.category) ? <ReleaseToggle studentId={studentId} category={g.category} on={releases.includes(g.category)} /> : null}
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </div>
  );
}
