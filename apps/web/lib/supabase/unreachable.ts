import type { SupabaseClient } from "@supabase/supabase-js";

type Builder = { method?: string; url?: URL; then: (ok?: unknown, no?: unknown) => unknown };
type Result = { status?: number; error?: unknown };

// supabase-js reports an unreachable database as an ordinary `{ data: null, error }`,
// which a page renders as "you have no tasks". A read that never reached the
// database must fail instead, so the error screen with Try again is shown.
// Only status 0 (no response at all, after the client's own retries): permission
// results and query errors are untouched. Plain writes keep returning their error.
export function throwWhenUnreachable(db: SupabaseClient) {
  let proto: object | null = Object.getPrototypeOf(db.from("users").select("id"));
  while (proto && !Object.prototype.hasOwnProperty.call(proto, "then")) proto = Object.getPrototypeOf(proto);
  const p = proto as (Builder & { __unreachable?: true }) | null;
  if (!p || p.__unreachable) return;
  p.__unreachable = true;
  const original = p.then;
  p.then = function (this: Builder, ok, no) {
    const read = this.method === "GET" || this.method === "HEAD" || Boolean(this.url?.pathname.includes("/rpc/"));
    const result = new Promise((res, rej) => original.call(this, res, rej)) as Promise<Result>;
    return result.then((r) => { if (read && r.status === 0 && r.error) throw new Error("The database could not be reached."); return r; }).then(ok as never, no as never);
  };
}
