import { Suspense } from "react";
import Link from "next/link";
import {
  AiBadge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PredictedGrades } from "@/components/shared/achievements-card";
import { AchievementsSlot } from "@/components/shared/achievements-slot";
import { Journey } from "@/components/shared/journey";
import { SharedReports } from "@/components/student/shared-reports";
import { EditProfileDialog } from "@/components/counsellor/edit-profile-dialog";
import { EditExtracurricularsDialog } from "@/components/student/edit-extracurriculars-dialog";
import { EditSubjectsDialog } from "@/components/student/edit-subjects-dialog";
import { EditTestScoresDialog } from "@/components/student/edit-test-scores-dialog";
import { CategoryPill, type ShortlistCategory } from "@/lib/status-display";

type Extracurricular = { activity?: string; role?: string; duration?: string };
type Profile = {
  grade: number | null;
  age: number | null;
  intended_major: string | null;
  career_interest: string | null;
  subjects: string[] | null;
  hobbies: string[] | null;
  preferred_countries: string[] | null;
  extracurriculars: Extracurricular[] | null;
  test_scores: Record<string, string | number> | null;
  predicted_grades: Record<string, number> | null;
  hobbies_ai_extracted: boolean | null;
  intended_major_ai_extracted: boolean | null;
  extracurriculars_ai_extracted: boolean | null;
};

const SHORTLIST_CATEGORIES: ShortlistCategory[] = ["reach", "target", "safety"];

export default async function StudentProfilePage() {
  const user = await getSessionUser();
  const supabase = await createClient();
  const [{ data }, { data: shortlistRows }] = await Promise.all([
    supabase
      .from("student_profiles")
      .select(
        "grade, age, intended_major, career_interest, subjects, hobbies, preferred_countries, extracurriculars, test_scores, predicted_grades, hobbies_ai_extracted, intended_major_ai_extracted, extracurriculars_ai_extracted",
      )
      .eq("user_id", user!.id)
      .maybeSingle(),
    supabase.from("shortlist_entries").select("category"),
  ]);

  const p = (data as Profile) ?? null;
  const shortlistCounts = (
    (shortlistRows as { category: ShortlistCategory | null }[] | null) ?? []
  ).reduce<Record<ShortlistCategory, number>>(
    (acc, row) => {
      if (row.category) acc[row.category] += 1;
      return acc;
    },
    { reach: 0, target: 0, safety: 0 },
  );
  const shortlistTotal =
    shortlistCounts.reach + shortlistCounts.target + shortlistCounts.safety;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
            My Profile
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            My Profile
          </h1>
        </div>
        <EditProfileDialog
          studentId={user!.id}
          intendedMajor={p?.intended_major ?? ""}
          careerInterest={p?.career_interest ?? ""}
          preferredCountries={(p?.preferred_countries ?? []).join(", ")}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>Direction and destinations.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Field
              label="Intended major"
              value={p?.intended_major ?? null}
              aiExtracted={p?.intended_major_ai_extracted ?? false}
            />
            <Field label="Career interest" value={p?.career_interest ?? null} />
            <Field
              label="Preferred countries"
              value={(p?.preferred_countries ?? []).join(", ") || null}
            />
            <Field label="Grade" value={p?.grade ? `Grade ${p.grade}` : null} />
          </CardContent>
        </Card>

        <Link
          href="/student/shortlist"
          // apple-design: had a hover lift but no press feedback, so clicking gave
          // no response until the next page painted — added active:scale so the
          // card responds the instant it's pressed (feedback on pointer-down, not
          // only hover/release), matching the Button/students-grid card pattern.
          // Component-level polish, not a token change.
          className="block rounded-lg outline-none transition-transform duration-150 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"
        >
          <Card className="h-full transition-colors duration-150 ease-out hover:bg-surface-muted">
            <CardHeader>
              <CardTitle>College Shortlist</CardTitle>
              <CardDescription>
                {shortlistTotal
                  ? `${shortlistTotal} ${shortlistTotal === 1 ? "university" : "universities"} on your list.`
                  : "Nothing on your list yet."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              {SHORTLIST_CATEGORIES.map((category) => (
                <span key={category} className="inline-flex items-center gap-1.5">
                  <CategoryPill category={category} />
                  <span className="text-sm font-semibold text-ink">
                    {shortlistCounts[category]}
                  </span>
                </span>
              ))}
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>Extracurriculars</CardTitle>
                {p?.extracurriculars_ai_extracted ? (
                  <AiBadge label="AI-extracted" />
                ) : null}
              </div>
              <EditExtracurricularsDialog
                extracurriculars={(p?.extracurriculars ?? []).map((ec) => ({
                  activity: ec.activity ?? "",
                  role: ec.role ?? "",
                  duration: ec.duration ?? "",
                }))}
              />
            </div>
            <CardDescription>From your onboarding.</CardDescription>
          </CardHeader>
          <CardContent>
            {p?.extracurriculars?.length ? (
              <ul className="flex flex-col gap-2">
                {p.extracurriculars.map((ec, i) => (
                  <li key={i} className="text-sm text-ink">
                    <span className="font-semibold">{ec.activity}</span>
                    {ec.role ? (
                      <span className="text-ink-secondary"> · {ec.role}</span>
                    ) : null}
                    {ec.duration ? (
                      <span className="text-ink-secondary"> · {ec.duration}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-tertiary">Nothing added yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Academics</CardTitle>
              <EditSubjectsDialog subjects={p?.subjects ?? []} />
            </div>
            <CardDescription>Subjects and scores.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field label="Subjects" value={(p?.subjects ?? []).join(", ") || null} />
            <PredictedGrades studentId={user!.id} subjects={p?.subjects ?? []} grades={p?.predicted_grades ?? {}} />
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  Test scores
                </span>
                <EditTestScoresDialog testScores={p?.test_scores ?? {}} />
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(p?.test_scores ?? {}).length ? (
                  Object.entries(p!.test_scores!).map(([k, v]) => (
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
            </div>
          </CardContent>
        </Card>

        <Suspense fallback={<Skeleton className="h-48 rounded-lg" />}><AchievementsSlot studentId={user!.id} own /></Suspense>

        <Card>
          <CardHeader>
            <CardTitle>Interests</CardTitle>
            <CardDescription>Hobbies and interests.</CardDescription>
          </CardHeader>
          <CardContent>
            <Field
              label="Hobbies"
              value={(p?.hobbies ?? []).join(", ") || null}
              aiExtracted={p?.hobbies_ai_extracted ?? false}
            />
          </CardContent>
        </Card>
        <Suspense fallback={null}><SharedReports studentId={user!.id} /></Suspense>
      </div>
      <Suspense fallback={<Skeleton className="h-48 rounded-lg" />}><Journey studentId={user!.id} viewer="student" /></Suspense>
    </div>
  );
}

function Field({
  label,
  value,
  aiExtracted,
}: {
  label: string;
  value: string | null;
  aiExtracted?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
        {label}
        {aiExtracted ? <AiBadge label="AI-extracted" /> : null}
      </span>
      <span className="text-sm text-ink">
        {value ?? <span className="text-ink-secondary">Not set</span>}
      </span>
    </div>
  );
}
