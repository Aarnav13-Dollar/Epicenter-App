import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadAssessments, type Item } from "@/lib/assessments";
import { AssessmentRunner } from "@/components/assessments/runner";

export default async function AssessmentPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const a = (await loadAssessments(db)).find((x) => x.key === key);
  if (!a) notFound();
  const [{ data: items }, { data: open }] = await Promise.all([
    db.from("assessment_items").select("id, position, section, prompt, options, figure").eq("assessment_id", a.id).order("position"),
    db.from("assessment_attempts").select("id, expires_at").eq("student_id", user.id).eq("assessment_id", a.id).eq("status", "in_progress").maybeSingle(),
  ]);
  let initial = null;
  if (open) {
    const { data } = await db.from("assessment_responses").select("item_id, value").eq("attempt_id", open.id);
    initial = { attemptId: open.id as string, expiresAt: open.expires_at as string | null, answers: Object.fromEntries((data ?? []).map((r) => [r.item_id as string, r.value as string])) };
  }
  return <AssessmentRunner assessment={a} items={(items ?? []) as Item[]} initial={initial} />;
}
