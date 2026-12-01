import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadAttempts, isBuilderUnlocked } from "@/lib/assessments";
import { loadOpportunities } from "@/lib/opportunities";
import { todayIST } from "@/lib/opportunity-view";
import { BuilderBrowse, type TrackStatus } from "@/components/builder/builder-browse";
import { BuilderTabs } from "@/components/builder/builder-tabs";
import { LockedBuilder } from "@/components/builder/plan-view";

export default async function BrowsePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const [attempts, opps, { data: profile }, { data: tracking }, { data: tasks }, { data: milestones }] = await Promise.all([
    loadAttempts(db, user.id), loadOpportunities(db), db.from("student_profiles").select("grade").eq("user_id", user.id).maybeSingle(),
    db.from("opportunity_tracking").select("opportunity_id, status"), db.from("tasks").select("plan_key").not("plan_key", "is", null), db.from("roadmap_milestones").select("id, title").eq("student_id", user.id),
  ]);
  const head = <div><h1 className="text-3xl font-bold tracking-tight text-ink">Profile Builder</h1><p className="mt-2 max-w-2xl text-sm text-ink-secondary">Everything in the database, yours to search. Sign-up always happens on the organiser&rsquo;s own page.</p></div>;
  if (!isBuilderUnlocked(attempts)) return <>{head}<LockedBuilder /></>;
  return <div className="flex flex-col gap-6">{head}<BuilderTabs /><BuilderBrowse items={opps.filter((o) => o.status === "approved" && o.india_eligible !== false)} added={(tasks ?? []).map((t) => t.plan_key as string)} grade={(profile?.grade as number | null) ?? null} milestones={milestones ?? []} today={todayIST()} tracking={Object.fromEntries((tracking ?? []).map((t) => [t.opportunity_id as string, t.status as TrackStatus]))} /></div>;
}
