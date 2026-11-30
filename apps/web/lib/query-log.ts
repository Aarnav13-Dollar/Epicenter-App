// Measurement only. Off unless EPICENTER_QUERY_LOG names a file. Records the
// method, table or function, start and duration of each Supabase or Gemini
// request: never a query value, a body, a header or a user.
import { appendFileSync } from "node:fs";

export function installQueryLog(file: string) {
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const start = Date.now();
    try { return await real(input, init); }
    finally { if (/supabase\.co|googleapis\.com/.test(url.host)) appendFileSync(file, JSON.stringify({ t: start, ms: Date.now() - start, m: init?.method ?? "GET", p: url.pathname.replace(/[0-9a-f-]{36}/g, ":id").slice(0, 80) }) + "\n"); }
  };
}
