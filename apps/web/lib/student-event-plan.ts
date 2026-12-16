// Pure part of the Stage 16 event pipeline: which scores an event touches, and a
// per-key debouncer. No server imports, so it is unit-tested directly.

export type Scorer = "completeness" | "compass" | "matches";
const ALL: Scorer[] = ["completeness", "compass", "matches"];

/**
 * Every event type a feature may record, and the scores it can move. Add a type
 * here when a feature needs one; an unknown type re-scores everything (safe).
 * The database only checks the shape (lower_snake_case), so no migration is needed.
 */
export const STUDENT_EVENT_TYPES = {
  // Foundation (Phase 0)
  profile_updated: ALL,
  enrolled: ["completeness"],
  promoted: ALL,
  graduated: [],
  // Documents and grades (items 2, 3)
  document_uploaded: [],
  grades_imported: ["completeness", "compass", "matches"],
  // Activities, achievements and confirmed work (items 4, 5)
  activity_added: ALL,
  activity_updated: ALL,
  activity_removed: ALL,
  achievement_added: ALL,
  achievement_removed: ALL,
  task_completed: ALL,
  task_unconfirmed: ALL,
  // Roadmaps (items 6, 8)
  roadmap_assigned: [],
  roadmap_unassigned: [],
  roadmap_requested: [],
  roadmap_request_approved: [],
  // Compass and assessments
  assessment_completed: ALL,
  compass_released: ["completeness", "matches"],
  // Shortlist and applications
  shortlist_changed: ["matches"],
  application_changed: [],
} as const satisfies Record<string, readonly Scorer[]>;

export type StudentEventType = keyof typeof STUDENT_EVENT_TYPES;

export const isEventTypeShape = (t: string) => /^[a-z][a-z0-9_]{1,48}$/.test(t);

export function scorersFor(types: readonly string[]): Set<Scorer> {
  const out = new Set<Scorer>();
  for (const t of types) {
    const known = (STUDENT_EVENT_TYPES as Record<string, readonly Scorer[]>)[t];
    for (const s of known ?? ALL) out.add(s);
  }
  return out;
}

type Timers = { set: (fn: () => void, ms: number) => unknown; clear: (h: unknown) => void };
const realTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };

/**
 * Collects items per key for `waitMs` after the last one, then runs once with all
 * of them. Every caller gets the same promise, which settles when that run ends.
 */
export function createDebouncer<T>(waitMs: number, run: (key: string, items: T[]) => Promise<void>, timers: Timers = realTimers) {
  const pending = new Map<string, { items: T[]; handle: unknown; promise: Promise<void>; resolve: () => void }>();
  return function push(key: string, item: T): Promise<void> {
    let p = pending.get(key);
    if (p) timers.clear(p.handle);
    else {
      let resolve!: () => void;
      const promise = new Promise<void>((r) => (resolve = r));
      p = { items: [], handle: null, promise, resolve };
      pending.set(key, p);
    }
    p.items.push(item);
    const entry = p;
    entry.handle = timers.set(() => {
      pending.delete(key);
      run(key, entry.items).catch(() => undefined).finally(entry.resolve);
    }, waitMs);
    return entry.promise;
  };
}
