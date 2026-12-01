"use client";

import { useState } from "react";
import { Check, Download, FileText } from "lucide-react";
import { Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill, buttonVariants } from "@epicenter/ui";
import { approvePlanVersion } from "@/lib/actions/plan-pdf";
import { fmtDate } from "@/lib/opportunity-view";
import { useAction } from "@/components/opportunities/opportunity-controls";

export interface VersionRow { id: string; term: string; approvedAt: string; approver: string | null; changes: string[]; current: boolean }
export function PlanPdfCard({ studentId, versions, mode, hash }: { studentId: string; versions: VersionRow[]; mode: "student" | "staff"; hash: string }) {
  const [asking, setAsking] = useState(false); const { busy, error, run } = useAction();
  const base = `/api/profile-plan/${studentId}`; const latest = versions[0]; const upToDate = Boolean(latest?.current);
  return (
    <Card id="plan-pdf" className="scroll-mt-6 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl"><CardTitle>Profile Plan PDF</CardTitle><CardDescription>{mode === "student" ? (latest ? (upToDate ? "Approved by your counsellor and up to date." : "Your profile has changed since your counsellor approved a copy. The approved one is still yours to use.") : "Preview it any time. Your counsellor approves a copy before you share it outside Epicenter.") : "Built live from current data, without counsellor-only notes. Only an approved copy can be shared."}</CardDescription></div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={base} download className={buttonVariants({ variant: "tertiary", size: "sm" })}><FileText aria-hidden />Preview</a>
          {latest ? <a href={`${base}?version=${latest.id}`} download className={buttonVariants({ size: "sm" })}><Download aria-hidden />{mode === "student" ? "Download my Profile Plan" : "Download approved copy"}</a> : null}
          {mode === "staff" ? (upToDate ? <StatusPill status="complete" label="Approved, up to date" /> : <Button size="sm" variant={latest ? "tertiary" : "primary"} onClick={() => setAsking(true)}><Check aria-hidden />Approve this version</Button>) : latest ? null : <StatusPill status="pending" label="Not approved yet" />}
        </div>
      </div>
      {versions.length ? <details className="mt-4 text-sm"><summary className="w-fit cursor-pointer text-ink-secondary underline underline-offset-4">Earlier copies and progress ({versions.length})</summary>
        <ul className="mt-3 flex flex-col divide-y divide-border-soft">{versions.map((v) => <li key={v.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5"><span className="font-semibold text-ink">{v.term}</span><span className="text-ink-secondary">{fmtDate(v.approvedAt)}{v.approver ? `, ${v.approver}` : ""}</span><span className="min-w-0 flex-1 text-ink-secondary">{v.changes.join(" · ")}</span><a href={`${base}?version=${v.id}`} download className="font-semibold text-ink underline underline-offset-4">Download<span className="sr-only"> the {v.term} copy</span></a></li>)}</ul></details> : null}
      <Dialog open={asking} onOpenChange={setAsking}><DialogContent strength="strong" className="bg-glass-heavy"><DialogHeader><DialogTitle>Approve this Profile Plan?</DialogTitle><DialogDescription>A dated copy is kept for this term. The student can download it and share it outside Epicenter, so preview it first.</DialogDescription></DialogHeader>
        {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        <DialogFooter><a href={base} download className={buttonVariants({ variant: "tertiary" })}>Preview</a><Button disabled={busy} onClick={async () => { const r = await run(() => approvePlanVersion(studentId, hash)); if (!r.error) setAsking(false); }}>{busy ? "Approving…" : "Approve"}</Button></DialogFooter></DialogContent></Dialog>
    </Card>
  );
}
