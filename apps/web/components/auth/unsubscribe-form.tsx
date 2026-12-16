"use client";

import { useState } from "react";
import { Button } from "@epicenter/ui";
import { unsubscribeEmail } from "@/lib/actions/automation";

const KIND: Record<string, string> = { reminder: "reminder emails", digest: "the weekly digest email", report: "monthly report emails" };

export function UnsubscribeForm({ token }: { token: string }) {
  const [state, setState] = useState<{ done?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (state?.done) return <p role="status" className="mt-5 rounded-md border border-border-soft bg-surface-raised p-3 text-sm text-ink">Done. You won&rsquo;t get {KIND[state.done] ?? "these emails"} any more.</p>;
  return (
    <div className="mt-5 flex flex-col gap-3">
      <Button disabled={busy} onClick={async () => { setBusy(true); const r = await unsubscribeEmail(token).catch(() => ({ error: "Something went wrong. Please try again." }) as { error: string; category?: string }); setBusy(false); setState(r.error ? { error: r.error } : { done: (r as { category?: string }).category ?? "" }); }}>{busy ? "Updating…" : "Stop these emails"}</Button>
      {state?.error ? <p role="alert" className="text-sm text-error-ink">{state.error}</p> : null}
    </div>
  );
}
