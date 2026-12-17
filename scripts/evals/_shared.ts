// Shared plumbing for the Epicenter OS eval adapters (../os/evals/<name>/adapter).
// Each adapter reads CASES (cases.jsonl), EVAL_ROOT (the eval folder) and OUT
// (where to write JSON), and runs the real product code with EPICENTER_AI=off.
// Run from the app root: `pnpm --silent tsx scripts/evals/<name>.ts`.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";

export const APP = resolve(__dirname, "../..");
const WEB = join(APP, "apps/web");

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (the eos eval runner sets CASES, EVAL_ROOT and OUT)`);
  return v;
}

// No model calls, ever: the adapters measure the rules-only product code.
process.env.EPICENTER_AI = "off";

export const readCases = <T>(): T[] =>
  readFileSync(env("CASES"), "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as T);

export const writeOut = (out: Record<string, unknown>) => writeFileSync(env("OUT"), JSON.stringify(out, null, 2));

/**
 * A read-only, RLS-scoped dev-Supabase client, signed in as the published test
 * student (tests/perf/routes.mjs). University reference data is readable by any
 * authenticated user; nothing here writes.
 */
export async function studentClient(): Promise<SupabaseClient> {
  const file = readFileSync(join(WEB, ".env.local"), "utf8");
  const read = (k: string) => file.match(new RegExp(`^${k}="?([^"\\n]+)"?`, "m"))?.[1];
  const url = read("NEXT_PUBLIC_SUPABASE_URL");
  const anon = read("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!url || !anon) throw new Error("apps/web/.env.local has no Supabase URL or anon key");
  const { createClient } = createRequire(join(WEB, "package.json"))("@supabase/supabase-js") as typeof import("@supabase/supabase-js");
  const { ROLES, PW } = (await import(join(APP, "tests/perf/routes.mjs"))) as { ROLES: { student: { email: string } }; PW: string };
  const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.auth.signInWithPassword({ email: ROLES.student.email, password: PW });
  if (error) throw new Error(`test student sign-in failed: ${error.message}`);
  return db;
}

export function run(main: () => Promise<void>) {
  main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
}
