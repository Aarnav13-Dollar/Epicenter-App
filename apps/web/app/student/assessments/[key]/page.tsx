import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadAssessments, loadItems } from "@/lib/assessments";
import { AssessmentRunner } from "@/components/assessments/runner";

export default async function AssessmentPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const id = `${key}-v1`;
  // Guessing the id lets everything load together; the definition check below decides.
  const [tests, guessed, { data: open }] = await Promise.all([
    loadAssessments(db), loadItems(db, id),
    db.from("assessment_attempts").select("id, assessment_id, expires_at, assessment_responses(item_id, value)").eq("student_id", user.id).eq("status", "in_progress"),
  ]);
  const a = tests.find((x) => x.key === key);
  if (!a) notFound();
  const items = a.id === id ? guessed : await loadItems(db, a.id);
  const mine = open?.find((o) => o.assessment_id === a.id);
  const initial = mine ? { attemptId: mine.id as string, expiresAt: mine.expires_at as string | null, answers: Object.fromEntries((mine.assessment_responses as { item_id: string; value: string }[]).map((r) => [r.item_id, r.value])) } : null;
  return <AssessmentRunner assessment={a} items={items} initial={initial} />;
}
