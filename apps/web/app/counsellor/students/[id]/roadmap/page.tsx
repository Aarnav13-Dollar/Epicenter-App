import { after } from "next/server";
import { Card } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import {
  runStalledDetection,
  getActiveStalledAlerts,
} from "@/lib/stalled-tasks";
import { StalledAlertsPanel } from "@/components/counsellor/stalled-alerts-panel";
import type { RoadmapDraft } from "@epicenter/ai";
import { firstName } from "@/lib/names";
import { GenerateRoadmap, RoadmapDraftPanel } from "@/components/counsellor/roadmap-generator";
import { AddMilestoneDialog } from "@/components/counsellor/add-milestone-dialog";
import { AddTaskDialog } from "@/components/counsellor/add-task-dialog";
import { TaskStatusWithConfirm } from "@/components/counsellor/confirm-task";
import { SaveAsTemplate } from "@/components/counsellor/template-controls";
import { ensureRequestDraft } from "@/lib/roadmap-input";
import type { TaskStatus } from "@/lib/tick-then-confirm";

type Milestone = { id: string; title: string };
type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  milestone_id: string | null;
};

function formatDue(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
  });
}

export default async function StudentRoadmapTab({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // Passive stalled-task detection runs after the response; active alerts read
  // now. The client is built here (not inside the callback) — after() runs
  // once the response is already sent, and createClient() needs cookies(),
  // which Next.js doesn't allow reading from inside an after() callback.
  after(() => runStalledDetection(supabase, id));
  // Stage 16 item 8: a student's own request becomes a draft here, on the counsellor's side.
  await ensureRequestDraft(supabase, id);
  const [stalledAlerts, { data: milestoneRows }, { data: taskRows }, { data: signalRows }, { data: draft }, { data: who }] =
    await Promise.all([
      getActiveStalledAlerts(id),
      supabase
        .from("roadmap_milestones")
        .select("id, title")
        .eq("student_id", id)
        .order("title"),
      supabase
        .from("tasks")
        .select("id, title, status, due_date, milestone_id")
        .eq("student_id", id)
        .order("due_date", { nullsFirst: false }),
      // AI-extracted signals for the category-aware nudge (Flow Plan §4.3):
      // a plain table read, grouped by category client-side below.
      supabase
        .from("student_signals")
        .select("category, tag_text")
        .eq("student_id", id)
        .order("extracted_at", { ascending: false }),
      // A student's request comes first, so it is never hidden behind the counsellor's own draft.
      supabase.from("roadmap_drafts").select("id, request, draft, ai_used, request_id").eq("student_id", id).eq("status", "draft").order("request_id", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("users").select("full_name").eq("id", id).maybeSingle(),
    ]);

  const milestones = (milestoneRows as Milestone[]) ?? [];
  const tasks = (taskRows as Task[]) ?? [];

  const signalsByCategory: Record<string, string[]> = {};
  for (const s of (signalRows as { category: string | null; tag_text: string | null }[]) ??
    []) {
    if (!s.category || !s.tag_text) continue;
    (signalsByCategory[s.category] ??= []).push(s.tag_text);
  }
  const tasksByMilestone = (mid: string | null) =>
    tasks.filter((t) => t.milestone_id === mid);

  const groups: { key: string; title: string; tasks: Task[] }[] = [
    ...milestones.map((m) => ({
      key: m.id,
      title: m.title,
      tasks: tasksByMilestone(m.id),
    })),
  ];
  const looseTasks = tasksByMilestone(null);
  if (looseTasks.length) {
    groups.push({ key: "none", title: "Other tasks", tasks: looseTasks });
  }

  return (
    <div className="flex flex-col gap-4">
      <StalledAlertsPanel alerts={stalledAlerts} studentId={id} />

      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto">{draft ? <a href="#roadmap-draft" className="text-sm font-semibold text-ink underline underline-offset-4">{draft.request_id ? `${firstName(who?.full_name as string | null, "The student")} asked for a roadmap. A draft is waiting for you` : "A draft is waiting for you"}</a> : null}</span>
        {tasks.length ? <SaveAsTemplate studentId={id} suggested={`${firstName(who?.full_name as string | null, "Student")}'s roadmap`} /> : null}
        <GenerateRoadmap studentId={id} hasDraft={Boolean(draft)} />
        <AddMilestoneDialog studentId={id} />
        <AddTaskDialog
          studentId={id}
          milestones={milestones}
          signalsByCategory={signalsByCategory}
        />
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-ink-tertiary">
          No roadmap yet. Add a milestone or a task to get started.
        </p>
      ) : (
        groups.map((g) => {
          const total = g.tasks.length;
          const done = g.tasks.filter((t) => t.status === "complete").length;
          const pct = total ? Math.round((done / total) * 100) : 0;

          return (
            <Card key={g.key}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-ink">{g.title}</h2>
                <span className="text-xs text-ink-tertiary">
                  {done}/{total} complete
                </span>
              </div>
              {g.key !== "none" ? (
                <div className="mb-4 h-2 overflow-hidden rounded-pill bg-surface-muted">
                  <div
                    className="h-full rounded-pill bg-yellow"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              ) : null}

              {g.tasks.length === 0 ? (
                <p className="text-sm text-ink-tertiary">No tasks yet.</p>
              ) : (
                <ul className="divide-y divide-border-soft">
                  {g.tasks.map((t) => (
                    <li
                      key={t.id}
                      id={`task-${t.id}`}
                      className="scroll-mt-6 flex flex-wrap items-center gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-ink">{t.title}</p>
                        {formatDue(t.due_date) ? (
                          <p className="text-xs text-ink-tertiary">
                            Due {formatDue(t.due_date)}
                          </p>
                        ) : null}
                      </div>
                      <TaskStatusWithConfirm taskId={t.id} status={t.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })
      )}

      {/* Last on the page, so a new draft never moves the milestones. */}
      {draft ? <RoadmapDraftPanel key={`${draft.id}:${draft.ai_used}`} draftId={draft.id as string} request={draft.request as string} draft={draft.draft as RoadmapDraft} aiUsed={draft.ai_used as boolean} requested={Boolean(draft.request_id)} firstName={firstName(who?.full_name as string | null, "the student")} /> : null}
    </div>
  );
}
