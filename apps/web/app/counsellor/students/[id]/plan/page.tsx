import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, Skeleton } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadPlan, loadReports } from "@/lib/profile-builder";
import { loadOpportunities } from "@/lib/opportunities";
import { todayIST } from "@/lib/opportunity-view";
import { BasedOn } from "@/components/shared/based-on";
import { GapView } from "@/components/builder/gap-view";
import { CustomItems, PlanBoard, RefreshPlanButton, RestoreRemoved } from "@/components/builder/plan-view";
import { AddToPlanDialog } from "@/components/builder/add-to-plan";
import { fieldForMajor } from "@epicenter/ai";
import { firstName } from "@/lib/names";
import { PlanPdfSlot } from "@/components/builder/plan-pdf-slot";
import { ReportsPanel } from "@/components/builder/reports";

export default async function CounsellorPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const [{ data: profile }, r, reports, opps] = await Promise.all([db.from("student_profiles").select("user_id, intended_major, users:user_id(full_name)").eq("user_id", id).maybeSingle(), loadPlan(db, id), loadReports(db, id), loadOpportunities(db)]);
  if (!profile) notFound();
  if (r.locked) return <Card className="py-10 text-center"><h2 className="text-xl font-bold text-ink">The plan opens after one assessment</h2><p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">Ask the student to finish any one test from their Assessments page.</p></Card>;
  const inPlan = new Set(r.plan.items.map((i) => i.key));
  const options = opps.filter((o) => o.status === "approved" && !inPlan.has(`opp:${o.id}`));
  const name = firstName((profile.users as unknown as { full_name: string | null } | null)?.full_name, "the student");
  const removed = r.overrides.removed.map((key) => ({ key, title: opps.find((o) => `opp:${o.id}` === key)?.title ?? "An action for the student's own work" }));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-semibold text-ink">{r.plan.stage.label}</p><div className="flex flex-wrap gap-2"><RefreshPlanButton studentId={id} /><AddToPlanDialog studentId={id} options={options} studentName={name} subject={fieldForMajor(profile.intended_major as string | null)?.subjects[0] ?? "economics"} /></div></div>
      <p className="text-sm text-ink-secondary">This is exactly what the student sees. It is built without any counsellor-only notes.</p>
      <BasedOn parts={r.plan.basis} />
      <GapView gaps={r.plan.gaps} />
      <PlanBoard plan={r.plan} accepted={r.accepted} studentId={id} mode="staff" today={todayIST()} />
      <CustomItems items={r.accepted} />
      <RestoreRemoved studentId={id} items={removed} />
      <Suspense fallback={<Skeleton className="h-[106px] rounded-lg" />}><PlanPdfSlot studentId={id} mode="staff" /></Suspense>
      <ReportsPanel studentId={id} reports={reports} />
    </div>
  );
}
