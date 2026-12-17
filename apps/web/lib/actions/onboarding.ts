"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { splitList, TOTAL_STEPS } from "@/lib/onboarding";
import { recordStudentEvent } from "@/lib/student-events";
import { parseFundingProfile } from "@/lib/funding-profile";

// Onboarding writes to the student's OWN student_profiles row (admin-created;
// RLS sp_update lets the student update their own). Skippable + resumable via
// onboarding_current_step; onboarding_completed_at is set only on finish.

async function patchProfile(
  patch: Record<string, unknown>,
): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase
    .from("student_profiles")
    .update(patch)
    .eq("user_id", user.id);
  return error?.message ?? null;
}

// full_name lives on users, not student_profiles — the name step (only one
// that isn't a student_profiles field) needs its own update call alongside
// the normal onboarding_current_step bookkeeping every step does.
async function patchUserName(fullName: string): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase
    .from("users")
    .update({ full_name: fullName })
    .eq("id", user.id);
  return error?.message ?? null;
}

async function saveOnboardingActivities(list: unknown[]): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const t = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const rows = list.flatMap((e) => {
    const o = (e ?? {}) as Record<string, unknown>;
    const title = t(o.activity, 160);
    return title.length >= 2 ? [{ student_id: user.id, title, role: t(o.role, 120) || null, duration_text: t(o.duration, 40) || null, source: "onboarding" }] : [];
  });
  const { error: delError } = await supabase.from("student_activities").delete().eq("student_id", user.id).eq("source", "onboarding");
  if (delError) return delError.message;
  if (rows.length) {
    const { error } = await supabase.from("student_activities").insert(rows);
    if (error) return error.message;
  }
  await recordStudentEvent("activity_added", user.id, { source: "onboarding", count: rows.length }, { db: supabase });
  return null;
}

export async function saveOnboardingStep(formData: FormData): Promise<void> {
  const step = Number(formData.get("step") ?? 0);
  const patch: Record<string, unknown> = {};
  let nameError: string | null = null;

  switch (step) {
    case 0: {
      const fullName = String(formData.get("full_name") ?? "").trim();
      if (fullName) nameError = await patchUserName(fullName);
      break;
    }
    case 1: {
      const age = Number(formData.get("age"));
      if (Number.isFinite(age) && age > 0) patch.age = age;
      break;
    }
    case 2: {
      const grade = Number(formData.get("grade"));
      if (grade === 11 || grade === 12) patch.grade = grade;
      break;
    }
    case 3: {
      // Stage 11 Prompt 11.6: SubjectGroupSelector submits a JSON array of
      // "{Subject} {HL|SL}" strings, not free text.
      const raw = String(formData.get("subjects") ?? "[]");
      try {
        const parsed = JSON.parse(raw);
        patch.subjects = Array.isArray(parsed) ? parsed : [];
      } catch {
        patch.subjects = [];
      }
      break;
    }
    case 4:
      patch.hobbies = splitList(String(formData.get("hobbies") ?? ""));
      break;
    case 5:
      patch.intended_major =
        String(formData.get("intended_major") ?? "").trim() || null;
      break;
    case 6: {
      // Stage 11 Prompt 11.5: ActivityListEditor submits a JSON array of
      // {activity, role, duration} objects via a hidden input, not free text.
      // Stage 16 B: they land in student_activities (source onboarding); the JSON
      // column is frozen. Re-saving this step replaces only its own rows.
      const raw = String(formData.get("extracurriculars") ?? "[]");
      let list: unknown[] = [];
      try {
        const parsed = JSON.parse(raw);
        list = Array.isArray(parsed) ? parsed : [];
      } catch {
        list = [];
      }
      nameError = await saveOnboardingActivities(list);
      break;
    }
    case 7: {
      // Stage 17: citizenships, residency, income band, prestige, career goal.
      const parsed = parseFundingProfile(formData);
      if ("error" in parsed) nameError = parsed.error;
      else Object.assign(patch, parsed.update);
      break;
    }
  }

  const isLast = step >= TOTAL_STEPS - 1;
  patch.onboarding_current_step = isLast ? TOTAL_STEPS : step + 1;
  if (isLast) patch.onboarding_completed_at = new Date().toISOString();

  const error = (await patchProfile(patch)) ?? nameError;
  revalidatePath("/onboarding");
  // A redirect back to the same route the form is already on is a redundant
  // extra navigation on top of what revalidatePath already triggers — every
  // step paid for two full round trips instead of one. Only redirect when
  // actually leaving the page (finishing onboarding). The ?welcome=1 flag
  // marks "just finished onboarding this session" — Home reads it to decide
  // whether to play the Stage 10 welcome sequence ahead of the tour, or (for
  // every other path into Home) just the plain Stage 9 tour-only experience.
  if (!error && isLast) redirect("/student/home?welcome=1");
}

export async function onboardingBack(formData: FormData): Promise<void> {
  const step = Number(formData.get("step") ?? 0);
  await patchProfile({ onboarding_current_step: Math.max(step - 1, 0) });
  revalidatePath("/onboarding");
}

export async function skipOnboarding(): Promise<void> {
  // Leave current step + no completed_at → resumable from Home later.
  redirect("/student/home");
}
