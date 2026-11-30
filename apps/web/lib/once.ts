import { createClient } from "@/lib/supabase/server";

// Makes a create safe against a double click or a repeated request: the same
// person sending the same thing within three seconds gets the first result
// instead of a second row. Keyed by user, so nothing is shared between people.
// Per process: enough for one server; a database key is the multi-server answer.
const WINDOW_MS = 3000;
const inFlight = new Map<string, Promise<unknown>>();

const describe = (v: unknown): unknown => (v instanceof FormData ? [...v.entries()].map(([k, x]) => [k, typeof x === "string" ? x : `${x.name}:${x.size}`]) : v);

export async function once<T>(name: string, args: unknown[], run: () => Promise<T>): Promise<T> {
  const { data } = await (await createClient()).auth.getClaims();
  if (!data) return run(); // signed out: the action itself refuses
  const key = JSON.stringify([data.claims.sub, name, args.map(describe)]);
  const running = inFlight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = run();
  inFlight.set(key, p);
  // A failure must be retryable at once.
  p.then((r) => setTimeout(() => inFlight.delete(key), (r as { error?: string } | undefined)?.error ? 0 : WINDOW_MS), () => inFlight.delete(key));
  return p;
}
