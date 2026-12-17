import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TOTAL_STEPS } from "@/lib/onboarding";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepForm } from "@/components/onboarding/onboarding-step-form";

// Student onboarding wizard — resumes from student_profiles.onboarding_current_step.
export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "student") redirect("/counsellor/dashboard");

  const supabase = await createClient();
  const [{ data: profile }, { data: userRow }, { data: acts }] = await Promise.all([
    supabase
      .from("student_profiles")
      .select(
        "grade, age, subjects, hobbies, intended_major, career_interest, citizenships, residency, family_income_band, prestige_priority, onboarding_current_step, onboarding_completed_at",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("users").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("student_activities").select("title, role, duration_text").eq("student_id", user.id).eq("source", "onboarding").order("created_at"),
  ]);

  // No profile (not admin-created) or already onboarded → Home.
  if (!profile || profile.onboarding_completed_at) redirect("/student/home");

  const step = Math.min(
    Math.max(profile.onboarding_current_step ?? 0, 0),
    TOTAL_STEPS - 1,
  );

  return (
    <OnboardingShell step={step} totalSteps={TOTAL_STEPS}>
      <OnboardingStepForm
        step={step}
        profile={{ ...profile, full_name: userRow?.full_name ?? null, funding: { citizenships: profile.citizenships ?? [], residency: profile.residency ?? null, family_income_band: profile.family_income_band ?? null, prestige_priority: profile.prestige_priority ?? null, career_goal: profile.career_interest ?? null }, extracurriculars: (acts ?? []).map((a) => ({ activity: a.title as string, role: (a.role as string | null) ?? "", duration: (a.duration_text as string | null) ?? "" })) }}
      />
    </OnboardingShell>
  );
}
