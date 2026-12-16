"use client";

import Link from "next/link";
import { useState } from "react";
import { AiBadge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill } from "@epicenter/ui";
import { useAction } from "@/components/opportunities/opportunity-controls";
import { approveFamilyReport, rebuildFamilyReport, rewordFamilyReport, saveFamilyReportDraft } from "@/lib/actions/automation";
import type { QueueReport } from "@/lib/parent-report";
import { fmtDate } from "@/lib/opportunity-view";

const monthName = (m: string) => new Date(`${m.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const list = (xs: string[]) => (xs.length ? xs.join(", ") : "None");

function Facts({ r }: { r: QueueReport }) {
  const f = r.facts;
  return (
    <details className="mt-3 rounded-md border border-border-soft bg-surface-subtle px-3 py-2 text-sm text-ink-secondary">
      <summary className="w-fit cursor-pointer font-semibold text-ink">Facts used</summary>
      <dl className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-[140px_minmax(0,1fr)]">
        {f.progress ? <><dt className="font-medium text-ink">Roadmap progress</dt><dd>{f.progress.complete} of {f.progress.total} tasks complete</dd></> : null}
        <dt className="font-medium text-ink">Confirmed complete</dt><dd>{list(f.done)}</dd>
        <dt className="font-medium text-ink">In progress</dt><dd>{list(f.inProgress)}</dd>
        <dt className="font-medium text-ink">Coming up</dt><dd>{f.next.length ? f.next.map((n) => `${n.title}${n.date ? ` (${fmtDate(n.date)})` : ""}`).join(", ") : "None"}</dd>
        <dt className="font-medium text-ink">Family notes</dt><dd>{f.notes?.length ? f.notes.map((n) => n.text).join(" · ") : "None released this month"}</dd>
      </dl>
      <p className="mt-2 text-xs">Only notes you marked for family are used. Private notes and notes shared only with the student never are.</p>
    </details>
  );
}

function DraftCard({ r, aiOn }: { r: QueueReport; aiOn: boolean }) {
  const [body, setBody] = useState(r.body);
  const [confirming, setConfirming] = useState<"send" | "rebuild" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const go = async (fn: () => Promise<{ error?: string; message?: string }>) => { setNote(null); const res = await run(fn); if (!res.error) { setConfirming(null); if (res.message) setNote(res.message); } return res; };
  const id = `report-${r.id}`;
  return (
    <Card className="p-5" aria-labelledby={`${id}-h`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`${id}-h`} className="font-bold text-ink"><Link href={`/counsellor/students/${r.student_id}/plan`} className="underline decoration-yellow decoration-2 underline-offset-2 hover:text-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow">{r.student}</Link>, {monthName(r.month)}</h3>
        <StatusPill status="pending" label="Draft, not sent" />
        {r.ai_used ? <AiBadge /> : null}
        <span className="text-xs text-ink-tertiary">{r.source === "scheduled" ? "Drafted on the 1st" : "Drafted by hand"}</span>
      </div>
      <label className="mt-3 block text-sm font-medium text-ink">Report text
        <textarea rows={7} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} className="mt-1 w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm font-normal leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-yellow" />
      </label>
      <Facts r={r} />
      {error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}
      {note ? <p role="status" className="mt-2 text-sm text-ink-secondary">{note}</p> : null}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={busy} onClick={() => setConfirming("send")}>Approve and send</Button>
        <Button size="sm" variant="tertiary" disabled={busy || body.trim() === r.body.trim()} onClick={() => go(() => saveFamilyReportDraft(r.id, body))}>Save draft</Button>
        {aiOn ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => go(() => rewordFamilyReport(r.id))}>Reword with AI</Button> : null}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming("rebuild")}>Rebuild from today&rsquo;s facts</Button>
      </div>
      <Dialog open={confirming !== null} onOpenChange={(o) => { if (!o) setConfirming(null); }}>
        <DialogContent className="bg-glass-heavy">
          {confirming === "send" ? <>
            <DialogHeader><DialogTitle>Send {r.student}&rsquo;s report for {monthName(r.month)}?</DialogTitle>
              <DialogDescription>It goes to {r.student} and to linked parents who agree to the current consent, in Epicenter and by email unless they have turned report emails off. You can&rsquo;t edit it once sent.</DialogDescription></DialogHeader>
            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-border-soft bg-surface-raised p-3 text-sm text-ink">{body.trim()}</p>
            <DialogFooter><Button variant="tertiary" onClick={() => setConfirming(null)}>Cancel</Button><Button disabled={busy || !body.trim()} onClick={() => go(() => approveFamilyReport(r.id, body))}>{busy ? "Sending…" : "Send report"}</Button></DialogFooter>
          </> : <>
            <DialogHeader><DialogTitle>Rebuild this draft?</DialogTitle>
              <DialogDescription>The text is rewritten from today&rsquo;s roadmap and family notes. Your edits to this draft are replaced.</DialogDescription></DialogHeader>
            <DialogFooter><Button variant="tertiary" onClick={() => setConfirming(null)}>Cancel</Button><Button disabled={busy} onClick={() => go(() => rebuildFamilyReport(r.id))}>Rebuild</Button></DialogFooter>
          </>}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function FamilyReportQueue({ drafts, sent, aiOn }: { drafts: QueueReport[]; sent: QueueReport[]; aiOn: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Waiting for your review" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Waiting for your review <span className="font-normal text-ink-secondary">({drafts.length})</span></h2>
        {drafts.length ? drafts.map((r) => <DraftCard key={r.id + r.body} r={r} aiOn={aiOn} />)
          : <Card className="p-5"><p className="text-sm text-ink-secondary">Nothing to review. Drafts appear here on the 1st of each month, or when you draft one from a student&rsquo;s plan.</p></Card>}
      </section>
      <section aria-label="Recently sent" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Recently sent</h2>
        {sent.length ? <Card className="p-0"><ul className="divide-y divide-border-soft">{sent.map((r) => (
          <li key={r.id} className="grid gap-x-5 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,1.4fr)_160px_minmax(0,1fr)] sm:items-center">
            <span className="font-semibold text-ink">{r.student}</span>
            <span className="text-sm text-ink-secondary">{monthName(r.month)}</span>
            <span className="flex items-center gap-2 text-sm text-ink-secondary">Sent {fmtDate(r.sent_to_family_at!.slice(0, 10))}, {r.sent_parent_count ?? 0} {r.sent_parent_count === 1 ? "parent" : "parents"}{r.ai_used ? <AiBadge /> : null}</span>
          </li>))}</ul></Card>
          : <Card className="p-5"><p className="text-sm text-ink-secondary">No reports sent yet.</p></Card>}
      </section>
    </div>
  );
}
