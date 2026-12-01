"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { moveTask } from "@/lib/actions/tracking";
import { useToast } from "@/components/shared/toast";
import type { MilestoneRef } from "@/lib/roadmap-placement";

export function MoveTask({ taskId, title, current, milestones }: { taskId: string; title: string; current: string | null; milestones: MilestoneRef[] }) {
  const [value, setValue] = useState(current ?? ""); const [busy, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const move = async (to: string) => {
    const before = value; setValue(to);
    const r = await moveTask(taskId, to).catch(() => ({ error: "We couldn't move that. Please try again." }));
    if (r.error) { setValue(before); toast({ text: r.error, error: true }); return; }
    toast({ text: <>Moved to <em className="font-semibold not-italic">{milestones.find((m) => m.id === to)?.title}</em></> }); start(() => router.refresh());
  };
  return <label className="text-xs text-ink-secondary">Under <select aria-label={`Milestone for ${title}`} value={value} disabled={busy} onChange={(e) => void move(e.target.value)} className="rounded-sm border border-border-soft bg-surface-raised px-1.5 py-0.5 text-xs text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow">{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>;
}
