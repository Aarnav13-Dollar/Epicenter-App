import { createClient } from "@/lib/supabase/server";
import { loadActivities, loadEvidenceOptions } from "@/lib/activities";
import { ActivitiesCard, type TaskLink } from "./activities-card";

/** My Profile (own) and the counsellor's Overview. Hidden entries are shown to both, marked. */
export async function ActivitiesSlot({ studentId, own }: { studentId: string; own: boolean }) {
  const db = await createClient();
  const [items, docs, { data: years }] = await Promise.all([
    loadActivities(db, studentId, { includeHidden: true }),
    loadEvidenceOptions(db, studentId),
    db.from("academic_years").select("id, label, is_current").order("start_date", { ascending: false }).limit(6),
  ]);
  const taskIds = items.flatMap((a) => (a.source_task_id ? [a.source_task_id] : []));
  const { data: tasks } = taskIds.length ? await db.from("tasks").select("id, evidence_url").in("id", taskIds) : { data: [] };
  const paths = (tasks ?? []).flatMap((t) => (t.evidence_url ? [t.evidence_url as string] : []));
  const signed = paths.length ? ((await db.storage.from("evidence").createSignedUrls(paths, 3600)).data ?? []) : [];
  const url = new Map(signed.flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));
  const roadmap = own ? "/student/roadmap" : `/counsellor/students/${studentId}/roadmap`;
  const links: Record<string, TaskLink> = Object.fromEntries((tasks ?? []).map((t) => [t.id as string, { href: `${roadmap}#task-${t.id}`, evidence: t.evidence_url ? url.get(t.evidence_url as string) ?? null : null }]));
  return (
    <ActivitiesCard
      studentId={studentId} own={own} items={items} links={links}
      documents={docs} years={(years ?? []) as { id: string; label: string; is_current: boolean }[]}
    />
  );
}
