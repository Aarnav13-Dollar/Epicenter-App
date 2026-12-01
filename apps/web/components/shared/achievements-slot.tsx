import { createClient } from "@/lib/supabase/server";
import { loadAchievements } from "@/lib/achievements";
import { AchievementsCard } from "./achievements-card";

export async function AchievementsSlot({ studentId, own }: { studentId: string; own: boolean }) {
  const db = await createClient(); const items = await loadAchievements(db, studentId);
  const paths = items.flatMap((a) => (a.evidence_path ? [a.evidence_path] : []));
  const signed = paths.length ? ((await db.storage.from("evidence").createSignedUrls(paths, 3600)).data ?? []) : [];
  return <AchievementsCard studentId={studentId} own={own} items={items} evidence={Object.fromEntries(signed.flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl]] : [])))} />;
}
