"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Send } from "lucide-react";
import { AiBadge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import type { CompassContent } from "@epicenter/ai";
import { buildCompass, releaseCompass } from "@/lib/actions/compass";

export function BuildCompassButton({ studentId, again }: { studentId: string; again?: boolean }) {
  // Stays busy until the new version is on screen, so an old one is never reviewed.
  const [refreshing, start] = useTransition(); const [working, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const router = useRouter();
  const run = async () => { setBusy(true); setError(null); const r = await buildCompass(studentId).catch(() => ({ error: "We couldn't build the Compass just now." })); setBusy(false); if (r.error) setError(r.error); else start(() => router.refresh()); };
  const busy = working || refreshing;
  return <div><Button variant={again ? "tertiary" : "primary"} size={again ? "sm" : "default"} onClick={run} disabled={busy}><RefreshCw aria-hidden />{busy ? "Reading the results…" : again ? "Rebuild" : "Build the Compass"}</Button>{error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}</div>;
}

export function ReleaseCompassDialog({ studentId, version, draft }: { studentId: string; version: number; draft: CompassContent }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState(draft.summary.map((c) => c.text));
  const [ids, setIds] = useState(draft.bridges.map((b) => b.fieldId));
  const [showGap, setShowGap] = useState(true);
  const [portrait, setPortrait] = useState<Record<string, string>>(() => Object.fromEntries((draft.portrait ?? []).map((s) => [s.id, s.text])));
  const router = useRouter();
  const release = async () => {
    setBusy(true); setError(null);
    const r = await releaseCompass(studentId, version, { summary, bridgeIds: ids, showGap, portrait }).catch(() => ({ error: "We couldn't release that." }));
    setBusy(false); if (r.error) setError(r.error); else { setOpen(false); router.refresh(); }
  };
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Send aria-hidden />Review and release</Button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent strength="strong" className="max-h-[85vh] w-[min(640px,calc(100vw-2rem))] overflow-auto bg-glass-heavy">
        <DialogHeader><DialogTitle>Review before the student sees it</DialogTitle><DialogDescription>This version was built without any counsellor-only notes. Scores and conversation starters are never shown.</DialogDescription></DialogHeader>
        <div className="flex flex-col gap-4">
          {draft.portrait?.length ? <fieldset className="flex flex-col gap-2"><legend className="mb-1 flex items-center gap-2 text-sm font-semibold text-ink">Who you are {draft.portrait.some((s) => s.ai) ? <AiBadge /> : null}</legend>
            <p className="text-xs text-ink-secondary">Edit a sentence, or empty it to leave it out. If you later share the Compass with family, they see only the sentences you left as they are, and never quotes from the student&rsquo;s story.</p>
            {draft.portrait.map((s) => <label key={s.id} className="flex flex-col gap-1 text-xs text-ink-secondary">{s.kind === "told" ? "They told us" : "Their answers suggest"}<textarea rows={2} aria-label={`${s.kind === "told" ? "They told us" : "Their answers suggest"}: ${s.id}`} value={portrait[s.id] ?? ""} onChange={(e) => setPortrait((x) => ({ ...x, [s.id]: e.target.value }))} className="rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow" /></label>)}</fieldset> : null}
          <fieldset className="flex flex-col gap-2"><legend className="mb-1 flex items-center gap-2 text-sm font-semibold text-ink">What stands out {draft.summary.some((c) => c.ai) ? <AiBadge /> : null}</legend>
            {summary.map((t, i) => <textarea key={i} aria-label={`Line ${i + 1}`} rows={2} value={t} onChange={(e) => setSummary((s) => s.map((x, j) => (j === i ? e.target.value : x)))} className="rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow" />)}</fieldset>
          {draft.gap || draft.bridges.length ? <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-sm font-semibold text-ink">Worth exploring</legend>
            {draft.gap ? <label className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" className="mt-0.5 size-4 accent-yellow" checked={showGap} onChange={(e) => setShowGap(e.target.checked)} />{draft.gap.text}</label> : null}
            {draft.bridges.map((b) => <label key={b.fieldId} className="flex items-start gap-2 text-sm text-ink"><input type="checkbox" className="mt-0.5 size-4 accent-yellow" checked={ids.includes(b.fieldId)} onChange={(e) => setIds((x) => (e.target.checked ? [...x, b.fieldId] : x.filter((y) => y !== b.fieldId)))} /><span><span className="font-semibold">{b.name}.</span> {b.claim.text}</span></label>)}</fieldset> : null}
          <div className="text-sm text-ink-secondary"><p className="font-semibold text-ink">Also included</p><ul className="list-disc pl-5">{[...draft.interests, ...draft.style, ...draft.reasoning].map((c, i) => <li key={i}>{c.text}</li>)}</ul></div>
          {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
        </div>
        <DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Not yet</Button><Button onClick={release} disabled={busy}>{busy ? "Releasing…" : "Release to student"}</Button></DialogFooter>
      </DialogContent></Dialog>
    </>
  );
}
