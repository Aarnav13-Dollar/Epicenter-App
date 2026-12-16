import { Suspense } from "react";
import { after } from "next/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { runRiskDetection, getActiveRiskFlags } from "@/lib/risk-flags";
import { getHandoffForMe } from "@/lib/handoff";
import { PredictedGrades } from "@/components/shared/achievements-card";
import { AchievementsSlot } from "@/components/shared/achievements-slot";
import { Journey } from "@/components/shared/journey";
import { ProfileGapsCard } from "@/components/counsellor/profile-gaps-card";
import { profileGaps } from "@/lib/profile-gaps";
import { EditProfileDialog } from "@/components/counsellor/edit-profile-dialog";
import { RiskFlagsPanel } from "@/components/counsellor/risk-flags-panel";
import { HandoffSnapshotCard } from "@/components/counsellor/handoff-snapshot-card";
import { SafetyChatsSlot } from "@/components/counsellor/safety-chats";

type Extracurricular = { activity?: string; role?: string; duration?: string };

type Profile = {
  grade: number | null;
  age: number | null;
  intended_major: string | null;
  career_interest: string | null;
  subjects: string[];
  hobbies: string[];
  preferred_countries: string[];
  extracurriculars: Extracurricular[];
  test_scores: Record<string, string | number>;
  predicted_grades: Record<string, number>;
};

export default async function StudentOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  const supabase = await createClient();

  // Passive risk detection runs after the response (never blocks the page);
  // newly flagged risks appear on the next load. Active flags are read now.
  // The client is built here (not inside the callback) — after() runs once
  // the response is already sent, and createClient() needs cookies(), which
  // Next.js doesn't allow reading from inside an after() callback.
  after(() => runRiskDetection(supabase, id));
  const [riskFlags, handoff, { data }, { count: achieved }, { data: attempts }, { data: release }, { data: priorities }] = await Promise.all([
    getActiveRiskFlags(id),
    getHandoffForMe(id),
    supabase
    .from("student_profiles")
    .select(
      "grade, age, intended_major, career_interest, subjects, hobbies, preferred_countries, extracurriculars, test_scores, predicted_grades",
    )
    .eq("user_id", id)
    .maybeSingle(),
    supabase.from("achievements").select("id", { count: "exact", head: true }).eq("student_id", id),
    supabase.from("assessment_attempts").select("assessment_id").eq("student_id", id).eq("status", "complete"),
    supabase.from("compass_releases").select("id").eq("student_id", id).limit(1).maybeSingle(),
    supabase.from("student_priorities").select("student_id").eq("student_id", id).maybeSingle(),
  ]);

  const p: Profile = {
    grade: data?.grade ?? null,
    age: data?.age ?? null,
    intended_major: data?.intended_major ?? null,
    career_interest: data?.career_interest ?? null,
    subjects: (data?.subjects as string[]) ?? [],
    hobbies: (data?.hobbies as string[]) ?? [],
    preferred_countries: (data?.preferred_countries as string[]) ?? [],
    extracurriculars: (data?.extracurriculars as Extracurricular[]) ?? [],
    test_scores: (data?.test_scores as Record<string, string | number>) ?? {},
    predicted_grades: (data?.predicted_grades as Record<string, number>) ?? {},
  };

  const { gaps, percent } = profileGaps({
    grade: p.grade, major: p.intended_major, career: p.career_interest, countries: p.preferred_countries, subjects: p.subjects, predicted: p.predicted_grades, scores: p.test_scores,
    activities: p.extracurriculars.length, hobbies: p.hobbies.length, achievements: achieved ?? 0, compassReleased: Boolean(release), priorities: Boolean(priorities),
    testsDone: [...new Set((attempts ?? []).map((a) => (a.assessment_id as string).replace(/-v\d+$/, "")))],
  }, `/counsellor/students/${id}`);

  return (
    <div className="flex flex-col gap-4">
      <HandoffSnapshotCard snapshot={handoff} />
      <RiskFlagsPanel flags={riskFlags} studentId={id} />
      <Suspense fallback={null}><SafetyChatsSlot studentId={id} /></Suspense>

      <ProfileGapsCard gaps={gaps} percent={percent} action={<EditProfileDialog key={edit} startOpen={edit === "profile"} studentId={id} intendedMajor={p.intended_major ?? ""} careerInterest={p.career_interest ?? ""} preferredCountries={p.preferred_countries.join(", ")} />} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>Direction and destinations.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Field label="Intended major" value={p.intended_major} />
            <Field label="Career interest" value={p.career_interest} />
            <Field
              label="Preferred countries"
              value={p.preferred_countries.join(", ") || null}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Extracurriculars</CardTitle>
            <CardDescription>Activities, roles, and duration.</CardDescription>
          </CardHeader>
          <CardContent>
            {p.extracurriculars.length ? (
              <ul className="flex flex-col gap-2">
                {p.extracurriculars.map((ec, i) => (
                  <li key={i} className="text-sm text-ink">
                    <span className="font-semibold">{ec.activity}</span>
                    {ec.role ? (
                      <span className="text-ink-secondary"> · {ec.role}</span>
                    ) : null}
                    {ec.duration ? (
                      <span className="text-ink-tertiary"> · {ec.duration}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-tertiary">Nothing recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Test scores &amp; academic history</CardTitle>
            <CardDescription>Scores and subjects.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {Object.entries(p.test_scores).length ? (
                Object.entries(p.test_scores).map(([k, v]) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 rounded-pill border border-border-strong bg-surface-muted px-3 py-1 text-xs font-semibold text-ink"
                  >
                    {k}: {String(v)}
                  </span>
                ))
              ) : (
                <span className="text-sm text-ink-tertiary">No scores yet.</span>
              )}
            </div>
            <Field label="Subjects" value={p.subjects.join(", ") || null} />
            <PredictedGrades studentId={id} subjects={p.subjects} grades={p.predicted_grades} />
          </CardContent>
        </Card>

        <Suspense fallback={<Skeleton className="h-48 rounded-lg" />}><AchievementsSlot studentId={id} own={false} /></Suspense>

        <Card>
          <CardHeader>
            <CardTitle>Interests</CardTitle>
            <CardDescription>Hobbies and interests.</CardDescription>
          </CardHeader>
          <CardContent>
            <Field label="Hobbies" value={p.hobbies.join(", ") || null} />
          </CardContent>
        </Card>
      </div>
      <Suspense fallback={<Skeleton className="h-48 rounded-lg" />}><Journey studentId={id} viewer="counsellor" /></Suspense>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">
        {label}
      </span>
      <span className="text-sm text-ink">
        {value ?? <span className="text-ink-tertiary">Not set</span>}
      </span>
    </div>
  );
}
