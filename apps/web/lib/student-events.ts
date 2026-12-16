import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { profileGaps } from "@/lib/profile-gaps";
import { loadGapInput } from "@/lib/profile-gaps-load";
import { compassFacts } from "@/lib/compass";
import { computeRun } from "@/lib/recommendations";
import type { ContextAudience } from "@/lib/student-context";
import { createDebouncer, isEventTypeShape, scorersFor, type Scorer, type StudentEventType } from "@/lib/student-event-plan";

export { STUDENT_EVENT_TYPES, type StudentEventType } from "@/lib/student-event-plan";

// Stage 16 event pipeline. Every feature that changes what we know about a
// student calls recordStudentEvent() once, after its own write succeeds. The
// event is stored through the caller's RLS-scoped client, then the profile
// completeness, Compass inputs and university matches are re-scored for that
// student, debounced, deterministically and with no AI. Features never write
// their own triggers or recompute code.

const DEBOUNCE_MS = 400;
type Job = { db: SupabaseClient; actorId: string; audience: ContextAudience; type: string; eventId: number };

const debounced = createDebouncer<Job>(DEBOUNCE_MS, async (_key, jobs) => {
  const last = jobs[jobs.length - 1]!;
  await recomputeStudent(last.db, studentOf(_key), {
    actorId: last.actorId, audience: last.audience, scorers: scorersFor(jobs.map((j) => j.type)), lastEventId: Math.max(...jobs.map((j) => j.eventId)),
  });
});
const studentOf = (key: string) => key.split(":")[0]!;

export type RecordResult = { id: number } | { error: string };

/**
 * Record that something happened to a student, then re-score them.
 * `type` should be a key of STUDENT_EVENT_TYPES; payload is small JSON (< 8 KB)
 * and must hold ids and labels only, never note text or file contents.
 * Pass `db` when you already hold the request's client; pass `wait: true` when the
 * caller needs the new scores before it returns (tests, a page that reads them next).
 */
export async function recordStudentEvent(
  type: StudentEventType | (string & {}), studentId: string, payload: Record<string, unknown> = {},
  opts: { db?: SupabaseClient; wait?: boolean } = {},
): Promise<RecordResult> {
  if (!isEventTypeShape(type)) return { error: "Unknown event type." };
  const db = opts.db ?? (await createClient());
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data, error } = await db.from("student_events").insert({ student_id: studentId, type, payload, actor_id: user.id }).select("id").single();
  if (error || !data) {
    Sentry.captureException(new Error(error?.message ?? "student_events insert returned nothing"), { tags: { feature: "student_events" }, extra: { type } });
    return { error: "We couldn't record that change." };
  }
  const audience = await audienceOf(db, user.id);
  const done = debounced(`${studentId}:${audience}`, { db, actorId: user.id, audience, type, eventId: data.id as number });
  if (opts.wait) await done;
  else keepAlive(done);
  return { id: data.id as number };
}

/** Keep the serverless function alive until the recompute finishes, without delaying the response. */
function keepAlive(p: Promise<void>) {
  try { after(p); } catch { /* outside a request (scripts, tests): the promise still runs */ }
}

async function audienceOf(db: SupabaseClient, uid: string): Promise<ContextAudience> {
  const { data } = await db.from("users").select("role").eq("id", uid).maybeSingle();
  return data?.role === "student" ? "student" : "counsellor";
}

const sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

/** Re-score one student now. Deterministic: the same records give the same scores. */
export async function recomputeStudent(
  db: SupabaseClient, studentId: string,
  opts: { actorId: string; audience: ContextAudience; scorers?: Set<Scorer>; lastEventId?: number },
): Promise<void> {
  const scorers = opts.scorers ?? new Set<Scorer>(["completeness", "compass", "matches"]);
  const row: Record<string, unknown> = { student_id: studentId, computed_at: new Date().toISOString() };
  if (opts.lastEventId) row.last_event_id = opts.lastEventId;
  try {
    const { data: prev } = await db.from("student_scores").select("compass_inputs_hash").eq("student_id", studentId).maybeSingle();
    await Promise.all([
      scorers.has("completeness") && (async () => {
        const { gaps, percent } = profileGaps(await loadGapInput(db, studentId), "");
        row.completeness = percent; row.gaps = gaps.map((g) => g.id);
      })(),
      scorers.has("compass") && (async () => {
        const hash = `${opts.audience}:${sha(await compassFacts(db, studentId, opts.audience))}`;
        row.compass_inputs_hash = hash;
        const before = prev?.compass_inputs_hash as string | undefined;
        if (before?.startsWith(`${opts.audience}:`) && before !== hash) row.compass_inputs_changed_at = new Date().toISOString();
      })(),
      scorers.has("matches") && (async () => {
        const run = await computeRun(db, studentId, opts.audience, opts.actorId, { ai: false });
        row.matches = run.results.slice(0, 10).map((r) => ({ id: r.universityId, fit: r.fitPct, band: r.band }));
      })(),
    ]);
    const { error } = await db.from("student_scores").upsert(row, { onConflict: "student_id" });
    if (error) throw new Error(error.message);
  } catch (err) {
    Sentry.captureException(err, { tags: { feature: "student_events_recompute" } });
  }
}
