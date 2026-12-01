"use client";

import { firstName } from "@/lib/names";
import { useState } from "react";
import { HandHelping } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { REASON_MAX, composeReason, type BuddyStatus } from "@/lib/alumni";
import { requestBuddy } from "@/lib/actions/alumni";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm font-normal text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

export function RequestMentoring({ id, name, topics, initial }: { id: string; name: string; topics: string[]; initial: BuddyStatus | null }) {
  const [status, setStatus] = useState(initial);
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const first = firstName(name, "them");
  const locked = status === "pending" || status === "approved";
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      const res = await requestBuddy(id, composeReason(reason, help));
      if (res.error) setError(res.error);
      else { setStatus("pending"); setError(null); setOpen(false); }
    } catch { setError("We couldn't reach the server. Please try again."); }
    setPending(false);
  };
  return (
    <>
      <Button type="button" disabled={locked} onClick={() => setOpen(true)}><HandHelping aria-hidden />{status === "pending" ? "Requested" : status === "approved" ? "Approved" : "Request mentoring"}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-glass-heavy">
          <DialogHeader><DialogTitle>Ask {first} to mentor you</DialogTitle><DialogDescription>Your counsellor reviews this and arranges any introduction. Your contact details aren&rsquo;t shared.</DialogDescription></DialogHeader>
          <form onSubmit={send} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">What would you like help with?
              <select value={help} onChange={(e) => setHelp(e.target.value)} className={field}><option value="">Choose a topic</option>{topics.map((t) => <option key={t}>{t}</option>)}<option>Something else</option></select></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">Why {first}?
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} required maxLength={REASON_MAX - 80} className={field} /></label>
            {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
            <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={pending || !reason.trim()}>{pending ? "Sending…" : "Send to counsellor"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
