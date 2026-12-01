import { createClient } from "@/lib/supabase/server";
import { compareVersions, loadPlanVersions, planHash, planPdfData } from "@/lib/plan-pdf-data";
import { PlanPdfCard } from "./plan-pdf";

/** Streams in behind a card of the same height, so the plan never waits for it. */
export async function PlanPdfSlot({ studentId, mode }: { studentId: string; mode: "student" | "staff" }) {
  const db = await createClient();
  const [data, versions] = await Promise.all([planPdfData(db, studentId), loadPlanVersions(db, studentId)]);
  if (!data) return null;
  const hash = planHash(data);
  return <PlanPdfCard studentId={studentId} mode={mode} hash={hash} versions={versions.map((v, i) => ({ id: v.id, term: v.term, approvedAt: v.approved_at, approver: v.approver, current: v.content_hash === hash, changes: compareVersions(v.snapshot, versions[i + 1]?.snapshot ?? null) }))} />;
}
