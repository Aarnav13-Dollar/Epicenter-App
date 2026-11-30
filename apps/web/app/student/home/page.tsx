import Link from "next/link";
import { ArrowRight, ClipboardList, Compass } from "lucide-react";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusPill,
  cn,
} from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TodoPanel, type MeetingItem } from "@/components/student/todo-panel";
import { ProductTour } from "@/components/shared/product-tour";
import { WelcomeSequence } from "@/components/shared/welcome-sequence";
import { STUDENT_TOUR_STEPS } from "@/lib/tour-steps";
import { formatDue } from "@/lib/format-due";
import type { Question } from "@/lib/actions/forms";

type Task = { id: string; title: string; status: string; due_date: string | null };
type Note = { id: string; final_text: string | null; created_at: string };
type FormAssignment = { form_id: string; status: string };
type FormRow = {
  id: string;
  title: string;
  source: string;
  questions: Question[] | null;
  external_form_id: string | null;
};
type MeetingRow = { id: string; title: string; starts_at: string | null };
type ShortlistRow = { id: string; category: string | null };

function firstName(full: string | null): string {
  if (!full) return "there";
  return full.split(" ")[0] ?? full;
}

export default async function StudentHomePage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await getSessionUser();
  const supabase = await createClient();
  const { welcome } = await searchParams;
  // Only true when the Finish action's redirect put ?welcome=1 in the URL —
  // never for any other path into Home, including an already-onboarded
  // account reaching the tour some other way. Once the tour actually mounts
  // (WelcomeSequence's "tour" phase) it marks product_tour_completed_at
  // immediately, so even a refresh with the flag still in the URL falls
  // through to tourCompleted below and skips straight past this.
  const justOnboarded = welcome === "1";

  const [{ data: userRow }, { data: profile }, { data: taskRows }, { data: noteRows }, { data: shortlist }, { data: assignmentRows }, { data: meetingRows }] =
    await Promise.all([
      supabase.from("users").select("full_name").eq("id", user!.id).maybeSingle(),
      supabase
        .from("student_profiles")
        .select("onboarding_completed_at, grade, subjects, product_tour_completed_at")
        .eq("user_id", user!.id)
        .maybeSingle(),
      supabase.from("tasks").select("id, title, status, due_date"),
      supabase
        .from("notes")
        .select("id, final_text, created_at")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase.from("shortlist_entries").select("id, category"),
      supabase.from("form_assignments").select("form_id, status, forms(id, title, source, questions, external_form_id)").eq("student_id", user!.id),
      supabase
        .from("calendar_events")
        .select("id, title, starts_at")
        .eq("student_id", user!.id)
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true })
        .limit(1),
    ]);

  const name = firstName(userRow?.full_name ?? null);
  const onboardingDone = Boolean(profile?.onboarding_completed_at);
  const grade = (profile as { grade: number | null } | null)?.grade ?? null;
  const subjects = (profile as { subjects: string[] | null } | null)?.subjects ?? [];
  const tourCompleted = Boolean(
    (profile as { product_tour_completed_at: string | null } | null)
      ?.product_tour_completed_at,
  );
  const tasks = (taskRows as Task[]) ?? [];
  const notes = (noteRows as Note[]) ?? [];
  const shortlistRows = (shortlist as ShortlistRow[]) ?? [];
  const shortlistCount = shortlistRows.length;
  const assignments = (assignmentRows as unknown as FormAssignment[]) ?? [];
  const established = tasks.length > 0 || notes.length > 0 || shortlistCount > 0;

  const incomplete = tasks.filter((t) => t.status !== "complete");
  const completed = tasks.filter((t) => t.status === "complete").length;
  const dueSoonest = [...incomplete]
    .filter((t) => t.due_date)
    .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime());
  const nextTask = dueSoonest[0] ?? incomplete[0];
  const overdueCount = incomplete.filter(
    (t) => t.due_date && new Date(t.due_date) < new Date(new Date().toDateString()),
  ).length;

  const shortlistTally = {
    reach: shortlistRows.filter((s) => s.category === "reach").length,
    target: shortlistRows.filter((s) => s.category === "target").length,
    safety: shortlistRows.filter((s) => s.category === "safety").length,
  };

  // Calendar-aware: only a real upcoming calendar_events row for this student
  // becomes a Meeting card — no meeting, no card.
  const nextMeetingRow = ((meetingRows as MeetingRow[]) ?? [])[0];
  const meeting: MeetingItem | null =
    nextMeetingRow && nextMeetingRow.starts_at
      ? { id: nextMeetingRow.id, title: nextMeetingRow.title, startsAt: nextMeetingRow.starts_at }
      : null;

  // SU8: forms sit alongside tasks in one To Do list — tasks always show
  // (roadmap data), forms only once a real one has been assigned.
  let todoItems: Parameters<typeof TodoPanel>[0]["items"] = tasks
    .filter((t) => t.status !== "complete")
    .map((t) => ({ kind: "task" as const, id: t.id, title: t.title, due: t.due_date }));
  if (assignments.length > 0) {
    const formById = new Map(((assignmentRows ?? []) as unknown as { forms: FormRow | null }[]).flatMap((a) => (a.forms ? [[a.forms.id, a.forms] as const] : [])));
    todoItems = [
      ...todoItems,
      ...assignments
        .map((a) => {
          const f = formById.get(a.form_id);
          if (!f) return null;
          return {
            kind: "form" as const,
            id: f.id,
            title: f.title,
            source: f.source,
            questions: f.questions,
            external_form_id: f.external_form_id,
            status: a.status,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    ];
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
          Home
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          Hi {name}
        </h1>
      </div>

      {!onboardingDone ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-reach-border bg-reach-bg p-4">
          <div className="flex items-start gap-3">
            <ClipboardList className="mt-0.5 size-5 shrink-0 text-reach-ink" aria-hidden />
            <div>
              <p className="font-semibold text-reach-ink">
                Finish setting up your profile
              </p>
              <p className="text-sm text-reach-ink/80">
                You skipped onboarding. Pick up where you left off.
              </p>
            </div>
          </div>
          <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
            Resume
          </Link>
        </div>
      ) : null}

      {/* SU1 Screen 10: the To Do panel is the dashboard grid's right-hand
          column in every variant (sparse or established), not a separate
          full-width block. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {!established ? (
          <Card className="text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-lg bg-surface-muted text-ink">
              <ClipboardList className="size-6" aria-hidden />
            </div>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-ink">
              Your journey starts here
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              Once your counsellor sets up your roadmap and shares notes, they&rsquo;ll
              appear here. In the meantime, keep your profile up to date.
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Hero — SU1 Screen 10's s-hero, restyled: a calm journey summary
                (§16.3) rather than the storyboard's plain "Welcome back".
                Stage 8 Prompt 8.4 second liveliness pass: soft decorative
                blurred accents (abstract, not clipart, consistent with the
                existing glass aesthetic — Doctrine §18.2 gives the student
                shell real room the counsellor shell doesn't have). */}
            <Card className="relative animate-in fade-in slide-in-from-bottom-2 overflow-hidden fill-mode-both duration-300 ease-out motion-reduce:animate-none">
              <div
                className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-reach-bg blur-3xl"
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -bottom-20 -left-10 size-40 rounded-full bg-target-bg blur-3xl"
                aria-hidden
              />
              <div className="relative flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-ink">
                    Welcome back, {name}
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {completed} of {tasks.length} tasks complete
                    {nextTask?.due_date ? ` · Next due ${formatDue(nextTask.due_date).toLowerCase()}` : ""}
                  </p>
                </div>
                <Link href="/student/roadmap" className={buttonVariants({ size: "sm" })}>
                  Continue your roadmap <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Grade card — SU1 Screen 10's s-grade-card. */}
              <Card
                className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both border-t-4 border-t-target-border duration-300 ease-out transition-transform hover:-translate-y-0.5 hover:shadow-glass-float motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{ animationDelay: "60ms" }}
              >
                <CardHeader>
                  <CardTitle>{grade ? `Grade ${grade}` : "My Profile"}</CardTitle>
                  <CardDescription>
                    {subjects.length ? subjects.join(" · ") : "No subjects on file yet."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href="/student/profile"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline"
                  >
                    My Profile <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </CardContent>
              </Card>

              {/* Roadmap — SU1 Screen 10's s-roadmap-card. No illustration
                  (Doctrine §11.6 bans decorative illustrations/emoji — the
                  storyboard's 🗺️ block is dropped, a restrained icon instead).
                  Top accent is grounded in real state (overdue vs on-track),
                  never an invented colour. */}
              <Card
                className={cn(
                  "animate-in fade-in slide-in-from-bottom-2 fill-mode-both border-t-4 duration-300 ease-out transition-transform hover:-translate-y-0.5 hover:shadow-glass-float motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                  overdueCount > 0 ? "border-t-overdue-border" : "border-t-complete-border",
                )}
                style={{ animationDelay: "110ms" }}
              >
                <CardHeader>
                  <CardTitle>Jump to Roadmap</CardTitle>
                  <CardDescription>
                    {overdueCount > 0
                      ? `${overdueCount} task${overdueCount === 1 ? "" : "s"} overdue`
                      : "Keep going, pick up where you left off."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div className="h-2 overflow-hidden rounded-pill bg-surface-muted">
                    <div
                      className={cn(
                        "h-full w-full origin-left rounded-pill transition-transform duration-200 ease-out",
                        overdueCount > 0 ? "bg-overdue-ink" : "bg-yellow",
                      )}
                      style={{
                        // transform, not width — width triggers layout/paint;
                        // scaleX is GPU-composited (emil-design-eng review, 6.5.8).
                        transform: `scaleX(${tasks.length ? completed / tasks.length : 0})`,
                      }}
                    />
                  </div>
                  {nextTask ? (
                    <div className="flex items-center gap-2">
                      <Compass className="size-4 shrink-0 text-ink-tertiary" aria-hidden />
                      <p className="text-sm text-ink-secondary">
                        Next: <span className="font-medium text-ink">{nextTask.title}</span>
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-ink-secondary">All caught up.</p>
                  )}
                  <Link
                    href="/student/roadmap"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline"
                  >
                    Open roadmap <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </CardContent>
              </Card>

              <Card
                className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both border-t-4 border-t-safety-border duration-300 ease-out transition-transform hover:-translate-y-0.5 hover:shadow-glass-float motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{ animationDelay: "160ms" }}
              >
                <CardHeader>
                  <CardTitle>Recent notes</CardTitle>
                  <CardDescription>Shared by your counsellor.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {notes.length ? (
                    notes.map((n) => (
                      <p key={n.id} className="line-clamp-2 text-sm text-ink">
                        {n.final_text}
                      </p>
                    ))
                  ) : (
                    <p className="text-sm text-ink-tertiary">No shared notes yet.</p>
                  )}
                  <Link
                    href="/student/notes"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline"
                  >
                    All notes <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </CardContent>
              </Card>

              {/* Shortlist — reach/target/safety semantic tokens (Doctrine
                  §7.4-7.6) are built for exactly this context. */}
              <Card
                className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both border-t-4 border-t-reach-border duration-300 ease-out transition-transform hover:-translate-y-0.5 hover:shadow-glass-float motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{ animationDelay: "210ms" }}
              >
                <CardHeader>
                  <CardTitle>Your shortlist</CardTitle>
                  <CardDescription>Universities you&rsquo;re considering.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-2xl font-bold text-ink">{shortlistCount}</p>
                  {shortlistCount > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {shortlistTally.reach > 0 ? (
                        <StatusPill status="reach" label={`${shortlistTally.reach} Reach`} />
                      ) : null}
                      {shortlistTally.target > 0 ? (
                        <StatusPill status="target" label={`${shortlistTally.target} Target`} />
                      ) : null}
                      {shortlistTally.safety > 0 ? (
                        <StatusPill status="safety" label={`${shortlistTally.safety} Safety`} />
                      ) : null}
                    </div>
                  ) : null}
                  <Link
                    href="/student/shortlist"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline"
                  >
                    Open shortlist <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        <div data-tour="todo" className="lg:sticky lg:top-4 lg:self-start">
          <TodoPanel items={todoItems} meeting={meeting} />
        </div>
      </div>

      {onboardingDone && !tourCompleted ? (
        justOnboarded ? (
          <WelcomeSequence name={name} steps={STUDENT_TOUR_STEPS} />
        ) : (
          <ProductTour steps={STUDENT_TOUR_STEPS} active />
        )
      ) : null}
    </div>
  );
}
