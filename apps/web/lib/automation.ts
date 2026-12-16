import { createHash, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { deliverOutbox, providerFromEnv, type OutboxRow } from "@epicenter/notify";

// Stage 16 Agent F (item 12): the Vercel cron side of the daily automation.
// The database does the work (reminders, digest, report drafts) in
// automation_run_daily(); this file only authorises the call and then delivers
// the email outbox through @epicenter/notify (dev mode logs, never sends).

/** Constant-time check of Vercel's `Authorization: Bearer <CRON_SECRET>` header. */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 24 || !header) return false;
  const a = createHash("sha256").update(header).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}

export function appUrl(env: Record<string, string | undefined> = process.env): string {
  const v = env.APP_URL || env.NEXT_PUBLIC_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "") || "http://localhost:3000";
  return v.replace(/\/+$/, "");
}

/** The school's date (Asia/Kolkata), YYYY-MM-DD. */
export const schoolToday = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

function anonClient(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Claim and deliver queued emails. `db` and `token` decide who may claim (cron token, or a signed-in admin with token null). */
export async function deliverQueuedEmail(db: SupabaseClient, token: string | null, opts: { users?: string[]; log?: (l: string) => void } = {}) {
  return deliverOutbox({
    provider: providerFromEnv(process.env, opts.log),
    appUrl: appUrl(),
    claim: async (limit) => {
      const { data, error } = await db.rpc("outbox_claim", { p_token: token, p_limit: limit, p_users: opts.users ?? null });
      if (error) throw new Error(error.message);
      return (data ?? []) as OutboxRow[];
    },
    mark: async (id, r) => {
      await db.rpc("outbox_mark", { p_token: token, p_id: id, p_ok: r.ok, p_provider: r.provider, p_provider_id: r.providerId ?? null, p_error: r.error ?? null });
    },
  });
}

/** The cron route's whole job. The token is the same CRON_SECRET; the database keeps only its hash. */
export async function runDailyFromCron(secret: string) {
  const db = anonClient();
  const { data, error } = await db.rpc("automation_run_daily", { p_token: secret, p_today: schoolToday() });
  if (error) throw new Error(`automation_run_daily: ${error.message}`);
  const mail = await deliverQueuedEmail(db, secret);
  return { run: data, mail };
}
