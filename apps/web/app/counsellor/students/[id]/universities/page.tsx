import { createClient } from "@/lib/supabase/server";
import { firstName } from "@/lib/names";
import { loadUniversityLife } from "@/lib/assessments";
import { studentWants, type WantsInput } from "@/lib/student-wants";
import { loadUniversitiesPage } from "@/lib/universities-page";
import { StudentWants } from "@/components/universities/student-wants";
import { UniversitiesBrowser } from "@/components/universities/universities-browser";

export default async function CounsellorUniversitiesTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const [{ universities, run, listed, student }, life, { data: p }, { data: priorities }, { data: mine }, { data: who }] = await Promise.all([
    loadUniversitiesPage(id, "counsellor"), loadUniversityLife(db, id), db.from("student_profiles").select("preferred_countries").eq("user_id", id).maybeSingle(),
    db.from("student_priorities").select("top_priority, location_pref, financial_aid_needed, culture_pref").eq("student_id", id).maybeSingle(), db.from("shortlist_entries").select("university_name").eq("student_id", id).eq("suggested_by", "student").order("id"),
    db.from("users").select("full_name").eq("id", id).maybeSingle(),
  ]);
  const wants = studentWants({ life, countries: (p?.preferred_countries as string[] | null) ?? [], major: student.major, priorities: priorities as WantsInput["priorities"], suggested: (mine ?? []).map((s) => s.university_name as string) });
  return <div className="flex flex-col gap-4"><StudentWants wants={wants} name={firstName(who?.full_name as string | null, "the student")} /><UniversitiesBrowser universities={universities} studentId={id} audience="counsellor" initialRun={run} listed={listed} basePath={`/counsellor/students/${id}/universities`} /></div>;
}
