import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, Skeleton } from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadPlan, loadReports } from "@/lib/profile-builder";
import { fmtDate, todayIST } from "@/lib/opportunity-view";
import { GapView } from "@/components/builder/gap-view";
import { CustomItems, LockedBuilder, PlanBoard, RefreshPlanButton } from "@/components/builder/plan-view";
import { BasedOn } from "@/components/shared/based-on";
import { BuilderTabs } from "@/components/builder/builder-tabs";
import type { TrackStatus } from "@/components/builder/builder-browse";
import { PlanPdfSlot } from "@/components/builder/plan-pdf-slot";
import { ReportCard } from "@/components/builder/reports";

export default async function ProfileBuilderPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const [r, reports, { data: profile }, { data: milestones }, { data: tracking }] = await Promise.all([
    loadPlan(db, user.id), loadReports(db, user.id), db.from("student_profiles").select("grade").eq("user_id", user.id).maybeSingle(), db.from("roadmap_milestones").select("id, title").eq("student_id", user.id), db.from("opportunity_tracking").select("opportunity_id, status"),
  ]);
  const placing = { grade: (profile?.grade as number | null) ?? null, milestones: milestones ?? [], tracking: Object.fromEntries((tracking ?? []).map((t) => [t.opportunity_id as string, t.status as TrackStatus])) };
  const reportList = <section id="reports" aria-label="Monthly reports" className="flex scroll-mt-6 flex-col gap-3"><h2 className="text-xl font-bold text-ink">Monthly reports</h2>{reports.length ? reports.map((x) => <ReportCard key={x.id} r={x} />) : <Card className="p-5"><p className="text-sm text-ink-secondary">Your counsellor shares a short report here each month.</p></Card>}</section>;
  // Stage 16 F: a sent monthly report links here, so it shows even before the plan opens.
  if (r.locked) return <div className="flex flex-col gap-7"><div><h1 className="text-3xl font-bold tracking-tight text-ink">Profile Builder</h1><LockedBuilder /></div>{reports.length ? reportList : null}</div>;
  const { plan } = r;
  const next = plan.items.filter((i) => i.dateKind === "deadline" && i.date).sort((a, b) => a.date!.localeCompare(b.date!))[0];
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-ink-secondary">{plan.stage.label}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Profile Builder</h1><p className="mt-2 max-w-2xl text-sm text-ink-secondary">What to do next, why, and by when. {next ? <>Your next closing date is <span className="font-semibold text-ink">{fmtDate(next.date!)}</span>, for {next.title}.</> : null} {plan.stage.note}</p></div><RefreshPlanButton studentId={user.id} /></div>
      <BuilderTabs />
      <BasedOn parts={plan.basis} />
      <GapView gaps={plan.gaps} student />
      <PlanBoard plan={plan} accepted={r.accepted} studentId={user.id} mode="student" today={todayIST()} placing={placing} />
      <CustomItems items={r.accepted} />
      <Suspense fallback={<Skeleton className="h-[106px] rounded-lg" />}><PlanPdfSlot studentId={user.id} mode="student" /></Suspense>
      <p className="text-xs text-ink-secondary">Dates marked &ldquo;closes&rdquo; come from the organiser&rsquo;s official page. Others are expectations or our suggestions, and say so. Hours are estimates. Your counsellor can see this plan.</p>
      {reportList}
    </div>
  );
}
