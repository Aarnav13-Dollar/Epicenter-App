import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { buttonVariants, Card, CardDescription, CardTitle } from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canUndo, plural, taskCount } from "@/lib/roadmap-templates";
import { loadPool, loadTemplates } from "@/lib/roadmap-template-data";
import { UndoAssignment } from "@/components/counsellor/template-controls";

// Stage 16 item 6: roadmap templates, shared across the counselling team.
// Composition after UI Ref 1's "My Habits" list: one card of compact rows with
// a count per row and one primary action in the header. Doctrine tokens only.
export default async function RoadmapTemplatesPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const user = await getSessionUser();
  if (user?.role !== "counsellor" && user?.role !== "head_of_counselling") redirect("/counsellor/dashboard");
  const archived = (await searchParams).archived === "1";
  const db = await createClient();
  const [templates, { pool }, { data: batches }] = await Promise.all([
    loadTemplates(db, { archived }),
    loadPool(db),
    db.from("roadmap_assignments").select("id, template_id, template_title, assigned_at, student_ids, task_count, undone_at, undo_result, by:assigned_by(full_name)").gte("assigned_at", new Date(Date.now() - 7 * 86_400_000).toISOString()).order("assigned_at", { ascending: false }).limit(20),
  ]);
  const names = Object.fromEntries(pool.map((s) => [s.id, s.name]));
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  type Batch = { id: string; template_id: string | null; template_title: string; assigned_at: string; student_ids: string[]; task_count: number; undone_at: string | null; undo_result: { removed: number; kept: unknown[] } | null; by: { full_name: string | null } | null };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Roadmaps</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Roadmap templates</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-secondary">Plans the whole counselling team can reuse. Give one to many students at once; each student gets their own copy to edit.</p>
        </div>
        <Link href="/counsellor/roadmap-templates/new" className={buttonVariants()}><Plus aria-hidden />New template</Link>
      </div>

      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <CardTitle>{archived ? "Archived templates" : "Templates"}</CardTitle>
          <Link href={archived ? "/counsellor/roadmap-templates" : "/counsellor/roadmap-templates?archived=1"} className="text-sm font-semibold text-ink underline underline-offset-4">{archived ? "Show current templates" : "Show archived"}</Link>
        </div>
        {templates.length === 0 ? (
          <p className="py-3 text-sm text-ink-secondary">{archived ? "Nothing archived." : "No templates yet. Build one here, or open a student's roadmap and choose “Save as template”."}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-soft" aria-label="Templates">
            {templates.map((t) => (
              <li key={t.id}>
                <Link href={`/counsellor/roadmap-templates/${t.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 transition-colors duration-150 ease-out hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{t.title}</span>
                    <span className="block truncate text-xs text-ink-secondary">{t.description ?? `By ${t.author ?? "a counsellor"}`}</span>
                  </span>
                  <span className="shrink-0 rounded-pill border border-border-soft bg-surface-raised px-2.5 py-1 text-xs font-semibold text-ink">{plural(t.content.milestones.length, "milestone")} · {plural(taskCount(t.content), "task")}</span>
                  <ChevronRight className="size-4 shrink-0 text-ink-tertiary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card id="recent" className="scroll-mt-6">
        <CardTitle>Recent assignments</CardTitle>
        <CardDescription>The last seven days. {user.role === "head_of_counselling" ? "Everyone's" : "Yours"}. Each can be undone for 24 hours.</CardDescription>
        {!(batches ?? []).length ? <p className="mt-3 text-sm text-ink-secondary">Nothing assigned this week.</p> : (
          <ul className="mt-3 flex flex-col divide-y divide-border-soft" aria-label="Recent assignments">
            {((batches ?? []) as unknown as Batch[]).map((b) => (
              <li key={b.id} data-testid="assignment-row" className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{b.template_title}</span>
                  <span className="block text-xs text-ink-secondary">{plural(b.student_ids.length, "student")} · {plural(b.task_count, "task")} · {when(b.assigned_at)}{user.role === "head_of_counselling" && b.by?.full_name ? ` · ${b.by.full_name}` : ""}</span>
                </span>
                {b.undone_at ? <span className="text-xs font-semibold text-ink-secondary">Undone{b.undo_result?.kept?.length ? `, ${b.undo_result.kept.length} kept` : ""}</span>
                  : canUndo(b.assigned_at, b.undone_at) ? <UndoAssignment id={b.id} title={b.template_title} students={b.student_ids.length} names={names} />
                  : <span className="text-xs text-ink-tertiary">Can&rsquo;t be undone after 24 hours</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
