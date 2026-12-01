import type { SupabaseClient } from "@supabase/supabase-js";

export const LEVELS = { school: "School", national: "National", international: "International" } as const;
export type Level = keyof typeof LEVELS;
export interface Achievement { id: string; title: string; level: Level; achieved_on: string | null; description: string | null; evidence_path: string | null }
export async function loadAchievements(db: SupabaseClient, studentId: string): Promise<Achievement[]> {
  const { data, error } = await db.from("achievements").select("id, title, level, achieved_on, description, evidence_path").eq("student_id", studentId).order("achieved_on", { ascending: false, nullsFirst: false }).order("id");
  if (error) throw new Error(error.message);
  return (data ?? []) as Achievement[];
}
