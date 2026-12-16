"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmTask, reopenTask } from "@/lib/actions/roadmap";
import { TaskStatusBadge } from "@/components/counsellor/task-status-badge";
import type { TaskStatus } from "@/lib/tick-then-confirm";

/**
 * Status and Confirm together. Deliberately NOT optimistic: Complete is the one
 * status that must never be shown before the server has recorded who confirmed
 * it (tick-then-confirm, CLAUDE.md §4). It shows as soon as that answer arrives,
 * without waiting for the page to refresh.
 */
export function TaskStatusWithConfirm({ taskId, status }: { taskId: string; status: TaskStatus }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [reopened, setReopened] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();
  const shown: TaskStatus = reopened ? "in_progress" : done ? "complete" : status;
  // Reopen takes the task back to in progress, and its profile entry off the profile.
  const reopen = () => {
    if (pending) return;
    setError(false);
    const fd = new FormData(); fd.set("taskId", taskId);
    start(async () => { const ok = await reopenTask(fd).catch(() => false); if (ok) { setReopened(true); setDone(false); router.refresh(); } else setError(true); });
  };
  const confirm = () => {
    if (done || pending) return;
    setError(false);
    const fd = new FormData(); fd.set("taskId", taskId);
    start(async () => { const ok = await confirmTask(fd).catch(() => false); if (ok) { setDone(true); setReopened(false); } else setError(true); });
  };
  return (
    <>
      <TaskStatusBadge status={shown} />
      {shown === "pending_review" ? (
        <button type="button" onClick={confirm} disabled={pending} className="rounded-md bg-yellow px-3 py-1.5 text-sm font-bold text-ink transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow disabled:opacity-60">
          {pending ? "Confirming…" : "Confirm"}
        </button>
      ) : null}
      {shown === "complete" ? (
        <button type="button" onClick={reopen} disabled={pending} className="rounded-md px-2 py-1 text-xs font-semibold text-ink-secondary underline underline-offset-4 transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow disabled:opacity-60">
          {pending ? "Reopening…" : "Reopen"}
        </button>
      ) : null}
      {error ? <span role="alert" className="text-xs text-error-ink">That didn&rsquo;t save. Try again.</span> : null}
    </>
  );
}
