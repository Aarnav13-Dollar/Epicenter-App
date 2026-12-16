"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Route } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { useToast } from "@/components/shared/toast";
import { requestRoadmap } from "@/lib/actions/roadmap-request";
import { GOAL_MAX, REQUEST_IDEAS } from "@/lib/roadmap-request-constants";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
export interface LatestRequest { goal: string; status: "waiting" | "approved" | "declined"; task_count: number | null; recent: boolean }

/** Student Roadmap, Stage 16 item 8. The student only ever sees their own request and its status, never the draft. */
export function AskForRoadmap({ latest }: { latest: LatestRequest | null }) {
  const [open, setOpen] = useState(false); const [goal, setGoal] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const router = useRouter(); const toast = useToast();
  if (latest?.status === "waiting") {
    return (
      <Card data-testid="roadmap-request" className="flex items-start gap-3">
        <Clock className="mt-0.5 size-5 shrink-0 text-ink-secondary" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">Waiting for your counsellor</p>
          <p className="mt-0.5 text-sm text-ink-secondary">You asked for a roadmap: &ldquo;{latest.goal}&rdquo;. Your counsellor will look at a plan and add what fits to your roadmap. Nothing changes until they do.</p>
        </div>
      </Card>
    );
  }
  const note = latest?.recent ? (latest.status === "approved"
    ? `Your counsellor added ${latest.task_count ?? 0} ${latest.task_count === 1 ? "task" : "tasks"} from your request “${latest.goal}”.`
    : `Your counsellor didn't add a plan for “${latest.goal}” this time. Talk to them about it at your next meeting.`) : null;
  return (
    <Card data-testid="roadmap-request" className="flex flex-wrap items-center gap-3">
      <Route className="size-5 shrink-0 text-ink-secondary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">Want a plan for something specific?</p>
        <p className="mt-0.5 text-sm text-ink-secondary">{note ?? "Tell your counsellor what you're aiming for. They'll review a plan before anything is added."}</p>
      </div>
      <Button size="sm" variant="secondary" onClick={() => { setError(null); setOpen(true); }}>Ask for a personalised roadmap</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-glass-heavy">
          <DialogHeader>
            <DialogTitle>Ask for a personalised roadmap</DialogTitle>
            <DialogDescription>Say what you want to work towards. Your counsellor reviews a plan, changes what they need to, and only then adds it to your roadmap. Epicenter plans your writing; it never writes it for you.</DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-3" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true); setError(null);
            const r = await requestRoadmap(goal).catch(() => ({ error: "Something went wrong. Please try again." }));
            setBusy(false); if (r.error) { setError(r.error); return; }
            setOpen(false); setGoal(""); toast({ text: "Sent to your counsellor" }); router.refresh();
          }}>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">Your goal<textarea rows={3} maxLength={GOAL_MAX} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={`For example, “${REQUEST_IDEAS[0]}”`} className={field} /></label>
            <div className="flex flex-wrap gap-2">{REQUEST_IDEAS.map((i) => <button key={i} type="button" onClick={() => setGoal(i)} className="rounded-pill border border-border-strong bg-surface-raised px-3 py-1.5 text-xs text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow">{i}</button>)}</div>
            {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
            <DialogFooter><Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy || goal.trim().length < 4}>{busy ? "Sending…" : "Send to my counsellor"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
