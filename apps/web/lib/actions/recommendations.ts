"use server";

import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { computeRun, type RecommendationRun } from "@/lib/recommendations";

export type RunState = { error?: string; run?: RecommendationRun };

// The audience comes from users.role in Postgres, never from the request or
// from editable auth metadata: a student can only ever get a student run.
export async function findRecommendations(studentId: string, ai = false): Promise<RunState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data: me } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  const isStudent = me?.role === "student";
  if (!me || (isStudent && studentId !== user.id)) return { error: "You can't view these recommendations." };
  if (!isStudent) {
    const { data: target } = await supabase.from("student_profiles").select("user_id").eq("user_id", studentId).maybeSingle();
    if (!target) return { error: "This student isn't on your caseload." };
  }
  try {
    return { run: await computeRun(supabase, studentId, isStudent ? "student" : "counsellor", user.id, { ai }) };
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "university_recommendation" } });
    return { error: "We couldn't work out your matches just now. Please try again." };
  }
}
