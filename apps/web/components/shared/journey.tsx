import { Card, CardContent, CardDescription, CardHeader, CardTitle, cn } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { journeyByGrade, type JourneyYear } from "@/lib/academic-year";

// Stage 16, item 7: the read-only Journey, Grade 9 → 12. Read through the
// viewer's own RLS (student_journey is SECURITY INVOKER), so a student sees
// their own and a counsellor only their caseload's.
export async function Journey({ studentId, viewer }: { studentId: string; viewer: "student" | "counsellor" }) {
  const db = await createClient();
  const { data, error } = await db.rpc("student_journey", { target: studentId });
  const years = (error ? [] : (data as JourneyYear[] | null) ?? []);
  const grades = journeyByGrade(years);

  return (
    <Card id="journey">
      <CardHeader>
        <CardTitle>Journey</CardTitle>
        <CardDescription>
          {viewer === "student" ? "Your school years, Grade 9 to 12. Past years stay here when you move up." : "Every school year on record, Grade 9 to 12. Read only."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? <p className="text-sm text-ink-secondary">The Journey couldn&rsquo;t load just now.</p> : (
          <ol className="relative flex flex-col gap-5 border-l border-border-soft pl-5" data-testid="journey">
            {grades.map(({ grade, years: ys }) => {
              const current = ys.some((y) => y.is_current);
              return (
                <li key={grade} className="relative">
                  <span aria-hidden className={cn("absolute -left-[26px] top-1 size-3 rounded-full border-2", current ? "border-yellow bg-yellow" : ys.length ? "border-ink bg-ink" : "border-border-strong bg-surface-raised")} />
                  <h3 className="text-sm font-bold text-ink">
                    Grade {grade}
                    {ys.map((y) => (
                      <span key={y.year_id} className="ml-2 font-normal text-ink-secondary">
                        {y.label}{y.section ? ` · ${y.section}` : ""}{current && y.is_current ? " · Now" : y.status === "graduated" ? " · Graduated" : ""}
                      </span>
                    ))}
                  </h3>
                  {ys.length === 0 ? (
                    <p className="mt-1 text-sm text-ink-tertiary">Not recorded on Epicenter.</p>
                  ) : ys.map((y) => <YearBody key={y.year_id} y={y} />)}
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function YearBody({ y }: { y: JourneyYear }) {
  const done = y.milestones.reduce((n, m) => n + m.done, 0);
  const total = y.milestones.reduce((n, m) => n + m.total, 0);
  const empty = !total && !y.activities.length && !y.achievements.length && !y.grades.length;
  if (empty) return <p className="mt-1 text-sm text-ink-tertiary">Nothing recorded for this year yet.</p>;
  return (
    <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {total ? <Row label="Roadmap" value={`${done} of ${total} tasks complete across ${y.milestones.length} ${y.milestones.length === 1 ? "milestone" : "milestones"}`} /> : null}
      {y.activities.length ? <Row label="Activities" value={y.activities.map((a) => (a.role ? `${a.title} (${a.role})` : a.title)).join(", ")} /> : null}
      {y.achievements.length ? <Row label="Achievements" value={y.achievements.map((a) => a.title).join(", ")} /> : null}
      {y.grades.length ? <Row label="Grades" value={y.grades.map((g) => `${g.subject}${g.level ? ` ${g.level}` : ""}: ${g.grade}`).join(", ")} /> : null}
      {y.counsellor ? <Row label="Counsellor" value={y.counsellor} /> : null}
    </dl>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold uppercase tracking-wide text-ink-tertiary">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}
