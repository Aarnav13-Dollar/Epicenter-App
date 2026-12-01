// Loads the definitions through the API as the Epicenter admin (RLS applies).
// Usage: EPI_EMAIL=… EPI_PASSWORD=… SUPABASE_URL=… SUPABASE_ANON_KEY=… node load.mjs
import { createClient } from "@supabase/supabase-js";
import { ASSESSMENTS, LIFE } from "./definitions.mjs";
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const ok = ({ error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); };
ok(await db.auth.signInWithPassword({ email: process.env.EPI_EMAIL, password: process.env.EPI_PASSWORD }), "sign in");
for (const a of [...ASSESSMENTS, LIFE]) {
  if ((await db.from("assessments").select("id").eq("id", a.id)).data?.length) continue; // already loaded
  const { items, ...row } = a;
  ok(await db.from("assessments").insert({ ...row, version: 1 }), a.id);
  const id = (i) => `${a.id}-${String(i + 1).padStart(2, "0")}`;
  ok(await db.from("assessment_items").insert(items.map((it, i) => ({ id: id(i), assessment_id: a.id, position: i + 1, section: it.section, prompt: it.prompt, options: it.options, figure: it.figure ?? null }))), "items");
  const keys = items.map((it, i) => ({ item_id: id(i), scale: it.scale, points: it.points })).filter((k) => k.points);
  if (keys.length) ok(await db.from("assessment_item_keys").insert(keys), "keys");
  console.log(a.id, items.length, keys.length);
}
