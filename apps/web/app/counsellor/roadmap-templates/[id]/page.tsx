import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/opportunity-view";
import { plural, taskCount } from "@/lib/roadmap-templates";
import { loadPool, loadTemplate } from "@/lib/roadmap-template-data";
import { TemplateEditor } from "@/components/counsellor/template-editor";
import { AssignTemplate } from "@/components/counsellor/assign-template";
import { ArchiveTemplate } from "@/components/counsellor/template-controls";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (user?.role !== "counsellor" && user?.role !== "head_of_counselling") redirect("/counsellor/dashboard");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const [t, { pool }] = await Promise.all([loadTemplate(db, id), loadPool(db)]);
  if (!t) notFound();
  const isHead = user.role === "head_of_counselling";
  // Mirrors rt_update (0065): the author (a counsellor) or the head.
  const editable = isHead || t.created_by === user.id;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link href="/counsellor/roadmap-templates" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Roadmap templates</Link>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{t.title}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{plural(t.content.milestones.length, "milestone")} · {plural(taskCount(t.content), "task")} · by {t.author ?? "a counsellor"}{t.archived_at ? " · archived" : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editable ? <ArchiveTemplate id={t.id} archived={Boolean(t.archived_at)} /> : null}
          {t.archived_at ? null : <AssignTemplate templateId={t.id} templateTitle={t.title} pool={pool} today={todayIST()} isHead={isHead} />}
        </div>
      </div>
      {editable ? null : <p className="text-sm text-ink-secondary">Only {t.author ?? "the counsellor who made it"} or the head of counselling can change this template. You can still assign it.</p>}
      <TemplateEditor key={t.updated_at} id={t.id} initial={{ title: t.title, description: t.description, content: t.content }} editable={editable && !t.archived_at} />
    </div>
  );
}
