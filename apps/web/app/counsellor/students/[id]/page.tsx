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
import { EditProfileDialog } from "@/components/counsellor/edit-profile-dialog";
import { RiskFlagsPanel } from "@/components/counsellor/risk-flags-panel";
import { HandoffSnapshotCard } from "@/components/counsellor/handoff-snapshot-card";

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

function completion(p: Profile): number {
  const checks = [
    Boolean(p.intended_major),
    Boolean(p.career_interest),
    p.preferred_countries.length > 0,
    Object.keys(p.test_scores).length > 0,
    p.extracurriculars.length > 0,
    p.subjects.length > 0,
    p.hobbies.length > 0,
    Boolean(p.age),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export default async function StudentOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // Passive risk detection runs after the response (never blocks the page);
  // newly flagged risks appear on the next load. Active flags are read now.
  // The client is built here (not inside the callback) — after() runs once
  // the response is already sent, and createClient() needs cookies(), which
  // Next.js doesn't allow reading from inside an after() callback.
  after(() => runRiskDetection(supabase, id));
  const [riskFlags, handoff, { data }] = await Promise.all([
    getActiveRiskFlags(id),
    getHandoffForMe(id),
    supabase
    .from("student_profiles")
    .select(
      "grade, age, intended_major, career_interest, subjects, hobbies, preferred_countries, extracurriculars, test_scores, predicted_grades",
    )
    .eq("user_id", id)
    .maybeSingle(),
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

  const pct = completion(p);

  return (
    <div className="flex flex-col gap-4">
      <HandoffSnapshotCard snapshot={handoff} />
      <RiskFlagsPanel flags={riskFlags} studentId={id} />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-ink-secondary">Profile completion</p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-ink">
              {pct}%
            </p>
          </div>
          <EditProfileDialog
            studentId={id}
            intendedMajor={p.intended_major ?? ""}
            careerInterest={p.career_interest ?? ""}
            preferredCountries={p.preferred_countries.join(", ")}
          />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-pill bg-surface-muted">
          <div className="h-full rounded-pill bg-yellow" style={{ width: `${pct}%` }} />
        </div>
      </Card>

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
