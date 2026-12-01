"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { cleanUpNote, logAiAction, looksLikeEssay } from "@epicenter/ai";
import { createClient } from "@/lib/supabase/server";

export type UpdateState = { error?: string; savedId?: string };

// Draft-then-approve clean-up (light, §2.5): returns a tidied DRAFT only.
export type CleanUpState = { error?: string; cleaned?: string; at?: number };

export async function cleanUpStudentUpdate(
  _prev: CleanUpState,
  formData: FormData,
): Promise<CleanUpState> {
  const raw = String(formData.get("text") ?? "").trim();
  if (!raw) return { error: "Write an update before cleaning it up." };
  // Tidying an essay would be writing it. Feedback on drafts happens elsewhere.
  if (looksLikeEssay(raw)) return { error: "This looks like an essay or statement. Epicenter doesn't rewrite those: the words need to stay yours. You can still share it as it is." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let cleaned: string;
  try {
    cleaned = await cleanUpNote(raw, "update");
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "clean_up" } });
    return {
      error: "AI clean-up is unavailable right now. Your update is unchanged.",
    };
  }

  try {
    await logAiAction(supabase, {
      feature: "clean_up",
      studentId: user.id,
      actorId: user.id,
      outputText: cleaned,
    });
  } catch (err) {
    // logging must never block the student's work — but a silently broken
    // audit trail (CLAUDE.md §4) still needs to be visible somewhere.
    Sentry.captureException(err, { tags: { ai_feature: "clean_up_log" } });
  }

  return { cleaned, at: Date.now() };
}

// "Add an Update" (SU5): a student adds a shared note (type student_update).
// If they approved an AI clean-up, raw_text keeps their original words and
// ai_cleaned drives the permanent badge. RLS only lets a student insert a
// shared student_update for themselves.
export async function addStudentUpdate(
  _prev: UpdateState,
  formData: FormData,
): Promise<UpdateState> {
  return once("addStudentUpdate", [formData], () => addStudentUpdateOnce(_prev, formData));
}
async function addStudentUpdateOnce(
  _prev: UpdateState,
  formData: FormData,
): Promise<UpdateState> {
  const text = String(formData.get("text") ?? "").trim();
  const aiCleaned = formData.get("ai_cleaned") === "true";
  const rawText = String(formData.get("raw_text") ?? "").trim() || text;
  const consentAt = String(formData.get("recording_consent_at") ?? "");
  if (!text) return { error: "Write an update first." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("notes")
    .insert({
      student_id: user.id,
      author_id: user.id,
      visibility: "shared",
      type: "student_update",
      raw_text: rawText,
      final_text: text,
      ai_cleaned: aiCleaned,
      ...(consentAt && !Number.isNaN(Date.parse(consentAt)) ? { recording_consent_at: new Date(consentAt).toISOString(), recording_consent_by: user.id } : {}),
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/student/notes");
  return { savedId: data.id as string };
}
