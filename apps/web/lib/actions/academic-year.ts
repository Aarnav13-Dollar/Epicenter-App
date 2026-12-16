"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { validateYearInput, type RolloverPreview } from "@/lib/academic-year";

export type RolloverState = { error?: string; preview?: RolloverPreview; doneAt?: number };

// "Start new academic year". The database function checks the role again and
// does the whole move in one transaction; this only validates and relays.
async function run(fd: FormData, commit: boolean): Promise<RolloverState> {
  const user = await getSessionUser();
  if (user?.role !== "head_of_counselling" && user?.role !== "admin") return { error: "Only an administrator or the Head of Counselling can do this." };
  const label = String(fd.get("label") ?? "").trim();
  const start = String(fd.get("start") ?? "").trim();
  const end = String(fd.get("end") ?? "").trim();
  const bad = validateYearInput(label, start, end);
  if (bad) return { error: bad };
  const db = await createClient();
  const { data, error } = await db.rpc("academic_year_rollover", { p_label: label, p_start: start, p_end: end, p_commit: commit });
  if (error) return { error: error.message.startsWith("Academic year") || error.message.startsWith("The ") || error.message.startsWith("Only") ? error.message : "We couldn't start the new year. Nothing was changed." };
  if (commit) {
    for (const p of ["/counsellor/team/academic-year", "/counsellor/students", "/counsellor/graduates", "/counsellor/team"]) revalidatePath(p);
    return { preview: data as RolloverPreview, doneAt: Date.now() };
  }
  return { preview: data as RolloverPreview };
}

export async function previewRollover(_prev: RolloverState, fd: FormData): Promise<RolloverState> {
  return run(fd, false);
}
export async function commitRollover(_prev: RolloverState, fd: FormData): Promise<RolloverState> {
  return run(fd, true);
}
