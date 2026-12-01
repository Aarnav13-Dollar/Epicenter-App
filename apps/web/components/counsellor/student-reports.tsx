"use client";

import { useState } from "react";
import { FileText, Upload } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { shareReport, uploadReport } from "@/lib/actions/student-reports";
import { byYear, REPORT_KINDS, type StudentReport } from "@/lib/student-reports";
import { fmtDate } from "@/lib/opportunity-view";
import { useToast } from "@/components/shared/toast";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
export function UploadReport({ studentId, years }: { studentId: string; years: string[] }) {
  const [open, setOpen] = useState(false); const { busy, error, run } = useAction(); const toast = useToast();
  return (<><Button size="sm" onClick={() => setOpen(true)}><Upload aria-hidden />Upload a report</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="bg-glass-heavy"><DialogHeader><DialogTitle>Upload a report</DialogTitle><DialogDescription>Only the counselling team sees it unless you share it. The same title in the same year becomes a new version.</DialogDescription></DialogHeader>
      <form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => uploadReport(studentId, new FormData(e.currentTarget))); if (!r.error) { setOpen(false); toast({ text: "Report uploaded" }); } }} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-1 text-sm font-medium text-ink">Kind<select name="kind" className={field}>{Object.entries(REPORT_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="flex flex-col gap-1 text-sm font-medium text-ink">School year<select name="academic_year" className={field}>{years.map((y) => <option key={y}>{y}</option>)}</select></label></div>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">Title<input name="title" required minLength={2} maxLength={120} className={field} /></label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">File (PDF or image, up to 20 MB)<input name="file" type="file" required accept="application/pdf,image/png,image/jpeg,image/webp" className="text-sm" /></label>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload"}</Button></DialogFooter></form></DialogContent></Dialog></>);
}
/** Shown at once, and put back if the server refuses. */
function ShareToggle({ studentId, v, who }: { studentId: string; v: StudentReport; who: "student" | "family" }) {
  const { busy, error, run } = useAction(); const [on, setOn] = useState(who === "student" ? v.shared_with_student : v.shared_with_family);
  return <label className="inline-flex items-center gap-2 text-ink"><input type="checkbox" className="size-4 accent-yellow" disabled={busy} checked={on} onChange={async (e) => { const next = e.target.checked; setOn(next); const r = await run(() => shareReport(studentId, v.id, who, next)); if (r.error) setOn(!next); }} />Share with {who}<span className="sr-only">: {v.title}, version {v.version}</span>{error ? <span role="alert" className="text-xs text-error-ink">{error}</span> : null}</label>;
}
export function ReportsByYear({ studentId, rows }: { studentId: string; rows: (StudentReport & { url: string | null })[] }) {
  if (!rows.length) return <Card><p className="text-sm text-ink-secondary">No reports yet. Upload the first one above.</p></Card>;
  return <div className="flex flex-col gap-6">{byYear(rows).map(({ year, groups }) => (
    <section key={year} aria-label={year}><h2 className="text-xl font-bold text-ink">{year}</h2><div className="mt-3 flex flex-col gap-3">{groups.map((g) => (
      <Card key={g.kind + g.title} className="p-5"><p className="text-xs font-semibold text-ink-secondary">{REPORT_KINDS[g.kind]}</p><h3 className="font-bold text-ink">{g.title}</h3>
        <ul className="mt-2 flex flex-col divide-y divide-border-soft">{g.versions.map((v, i) => { const url = rows.find((r) => r.id === v.id)?.url; return <li key={v.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-2.5 text-sm"><span className="min-w-0 flex-1 text-ink">Version {v.version}{i === 0 && g.versions.length > 1 ? " (latest)" : ""}<span className="text-ink-secondary"> · {fmtDate(v.uploaded_at)}{v.uploader ? `, ${v.uploader}` : ""}</span></span>
          {v.kind === "recommendation" ? <span className="text-xs text-ink-secondary">Confidential to the team</span> : (["student", "family"] as const).map((w) => <ShareToggle key={w} studentId={studentId} v={v} who={w} />)}
          {url ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-ink underline underline-offset-4"><FileText className="size-4" aria-hidden />Open<span className="sr-only"> {v.title}, version {v.version}</span></a> : null}</li>; })}</ul></Card>))}</div></section>))}</div>;
}
