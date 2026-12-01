// Links the fixture parent (consent given) for a measurement or soak run, through
// the same invite and consent functions as the app, and undoes it afterwards.
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { PW, S13 } from "./routes.mjs";
const require = createRequire(new URL("../e2e/package.json", import.meta.url));
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(readFileSync(new URL("../../apps/web/.env.local", import.meta.url), "utf8").split("\n").map((l) => l.match(/^(NEXT_PUBLIC_SUPABASE_\w+)="?([^"\n]*)/)).filter(Boolean).map((m) => [m[1], m[2]]));
export async function client(email) { const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }); const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: PW }); if (error) throw error; return c; }
export async function linkParent() {
  const [c, p] = await Promise.all([client("rls-counsellor1"), client("s13-parent")]); const { data: { user } } = await c.auth.getUser();
  const undo = async () => { await c.from("parent_links").delete().eq("student_id", S13); await c.from("parent_invites").update({ revoked_at: new Date().toISOString() }).eq("student_id", S13).is("used_at", null); };
  await undo(); const token = randomBytes(32).toString("base64url");
  for (const r of [await c.from("parent_invites").insert({ student_id: S13, email: "s13-parent@epicenter-test.dev", token_hash: createHash("sha256").update(token).digest("hex"), created_by: user.id }), await p.rpc("accept_parent_invite", { token }), await p.rpc("give_parent_consent", { student: S13, consent_version: (await p.from("consent_texts").select("version").eq("active", true).single()).data.version })]) if (r.error) throw r.error;
  return undo;
}
