"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import { checkGoal } from "@/lib/roadmap-request";

export type RequestState = { error?: string; ok?: boolean; refused?: boolean };

/**
 * The student's side of "Ask for a personalised roadmap". Stores only the goal.
 * The draft is built on the counsellor's side and nothing reaches the roadmap
 * until a counsellor approves it (lib/roadmap-input.ts, approveRoadmap).
 */
export async function requestRoadmap(raw: string): Promise<RequestState> {
  const check = checkGoal(String(raw ?? ""));
  // Refused before anything is read, stored or sent.
  if (!check.ok) return { error: check.error, refused: check.refused };
  return once("requestRoadmap", [check.goal], async () => {
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const { data, error } = await db.from("roadmap_requests").insert({ student_id: user.id, goal: check.goal }).select("id").single();
    if (error || !data) {
      if (error?.code === "23505") return { error: "You already have a request waiting for your counsellor." };
      if (error && !/row-level security/i.test(error.message)) Sentry.captureException(new Error(error.message), { tags: { feature: "roadmap_request" } });
      return { error: "Only students can ask for a roadmap here." };
    }
    await recordStudentEvent("roadmap_requested", user.id, { request_id: data.id }, { db });
    revalidatePath("/student/roadmap");
    return { ok: true };
  });
}
