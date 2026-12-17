import type { SupabaseClient } from "@supabase/supabase-js";
import { buildStudentContext, STUDENT_VISIBLE, type StudentContextBundle } from "@/lib/student-context";
import { loadFundingReference, loadUniversities } from "@/lib/university-data";
import { ibPredicted } from "@/lib/ib-total";
import { testScore } from "@/lib/recommendations";
import { isIncomeBand } from "../../../../packages/ai/src/funding";
import { deadlineLabel, todayIST, typeLabel, subjectLabel } from "@/lib/opportunity-view";
import { loadAchievements } from "@/lib/achievements";
import type { AskData } from "./respond";
import type { ApplicationRow, GradeRow, NoteRow, OpportunityRec, TaskRow } from "./answers";

// Every read goes through `db`, the signed-in student's own RLS-scoped client
// (createClient() in the route). Never a privileged client. RLS is what keeps
// private notes and other students' rows out; the student bundle ALSO filters
// notes to shared/family explicitly.
export function askData(db: SupabaseClient, studentId: string): AskData {
  const once = <T,>(f: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= f()); };
  const ctx = once<StudentContextBundle>(() => buildStudentContext(db, studentId, "student"));
  const tasks = once(async (): Promise<TaskRow[]> => {
    const { data, error } = await db.from("tasks").select("title, status, due_date, roadmap_milestones(title)").eq("student_id", studentId).order("due_date", { nullsFirst: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as { title: string; status: string; due_date: string | null; roadmap_milestones: { title: string } | null }[])
      .map((t) => ({ title: t.title, status: t.status, due_date: t.due_date, milestone: t.roadmap_milestones?.title ?? null }));
  });
  const shortlist = once(async () => {
    const { data, error } = await db.from("shortlist_entries").select("university_name, course, category, status, deadline").eq("student_id", studentId).order("university_name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });
  return {
    today: todayIST(),
    universities: once(async () => (await loadUniversities(db)).map((u) => ({
      id: u.id, name: u.name, country: u.country, city: u.city, setting: u.setting, acceptanceRate: u.acceptanceRate, typicalIbPoints: u.typicalIbPoints,
      ibText: u.ibText, ibByCourse: u.ibByCourse.map((c) => ({ course: c.course, points: c.points })), deadlines: u.deadlines, tuition: u.tuition, currency: u.currency,
      qsRank: u.qsRank, applicationSystem: u.applicationSystem, flagship: u.flagship, courses: u.courses, scholarships: u.scholarships.map((s) => s.name),
    }))),
    profile: once(async () => {
      const [b, achievements] = await Promise.all([ctx(), loadAchievements(db, studentId)]);
      if (!b.profile) return null;
      return {
        intended_major: b.profile.intended_major, career_interest: b.profile.career_interest, subjects: b.profile.subjects ?? [],
        preferred_countries: b.profile.preferred_countries ?? [], test_scores: b.profile.test_scores ?? {}, predicted_grades: b.profile.predicted_grades ?? {},
        // Stage 16 B: activities come from student_activities (the JSON list is frozen).
        extracurriculars: (b.activities ?? []).map((a) => ({ activity: a.title, role: a.role ?? undefined })), achievements: achievements.map((a) => a.title),
      };
    }),
    shortlist,
    compass: once(async () => { const b = await ctx(); return b.compass ? { summary: b.compass.summary, fields: b.compass.fields } : null; }),
    grades: once(async (): Promise<GradeRow[]> => {
      const { data, error } = await db.from("student_grades").select("subject, level, term, grade, source").eq("student_id", studentId).order("subject");
      if (error) throw new Error(error.message);
      return (data ?? []) as GradeRow[];
    }),
    tasks,
    applications: once(async (): Promise<ApplicationRow[]> => {
      const { data, error } = await db.from("applications")
        .select("status, decision, deposit_deadline, shortlist_entries(university_name, course), application_requirements(title, status)").eq("student_id", studentId);
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as { status: string; decision: string | null; deposit_deadline: string | null; shortlist_entries: { university_name: string; course: string | null } | null; application_requirements: { title: string; status: string }[] }[])
        .map((a) => ({ university: a.shortlist_entries?.university_name ?? "An application", course: a.shortlist_entries?.course ?? null, status: a.status, decision: a.decision, deposit_deadline: a.deposit_deadline, requirements: a.application_requirements ?? [] }));
    }),
    notes: once(async (): Promise<NoteRow[]> => {
      const { data, error } = await db.from("notes").select("created_at, type, final_text, visibility").eq("student_id", studentId)
        .in("visibility", STUDENT_VISIBLE).not("final_text", "is", null).order("created_at", { ascending: false }).limit(3);
      if (error) throw new Error(error.message);
      return (data ?? []).map((n) => ({ created_at: n.created_at as string, type: n.type as string, text: n.final_text as string }));
    }),
    opportunities: async (question: string): Promise<OpportunityRec[]> => {
      const { data, error } = await db.from("opportunities")
        .select("title, organiser, type, subjects, vertical, grades, cost_type, deadline, last_deadline, event_date, self_paced, status, value_note")
        .eq("status", "approved").limit(500);
      if (error) throw new Error(error.message);
      const today = todayIST();
      const stop = new Set("any some good find show for what are there the can you should recommend suggest could would about with and get join apply more".split(" "));
      const generic = /^(opportunit|competition|olympiad|summer|program|internship|hackathon|volunteer|idea|thing)/;
      const topic = question.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !stop.has(w) && !generic.test(w)).map((w) => (w === "maths" ? "math" : w.replace(/s$/, "")));
      const rows = (data ?? []) as { title: string; organiser: string; type: string; subjects: string[]; vertical: string; grades: number[]; cost_type: string; deadline: string | null; last_deadline: string | null; event_date: string | null; self_paced: boolean; status: "approved"; value_note: string | null }[];
      const live = rows.filter((o) => !o.deadline || o.deadline >= today);
      const scored = live.map((o) => {
        const text = `${o.title} ${o.organiser} ${o.value_note ?? ""} ${typeLabel(o.type)} ${o.subjects.map(subjectLabel).join(" ")}`.toLowerCase();
        return { o, score: topic.filter((w) => text.includes(w)).length };
      });
      const pick = (topic.length ? scored.filter((s) => s.score > 0) : scored)
        .sort((a, b) => b.score - a.score || (a.o.deadline ?? "9999").localeCompare(b.o.deadline ?? "9999")).slice(0, 3);
      return pick.map(({ o }) => ({ title: o.title, organiser: o.organiser, type: typeLabel(o.type), cost: o.cost_type === "free" ? "free" : "paid", when: deadlineLabel(o, today) }));
    },
    // Stage 17: eligibility facts from the student's own row (RLS), plus the
    // verified funding dataset (reference data, readable by any signed-in user).
    funding: once(async () => {
      const [{ data: p, error }, ref] = await Promise.all([
        db.from("student_profiles").select("intended_major, test_scores, citizenships, residency, family_income_band").eq("user_id", studentId).maybeSingle(),
        loadFundingReference(db),
      ]);
      if (error) throw new Error(error.message);
      const scores = (p?.test_scores ?? {}) as Record<string, string | number>;
      return {
        today: todayIST(), scholarships: ref.scholarships, aid: ref.aid,
        facts: {
          ibPredicted: ibPredicted(scores), sat: testScore(scores, "SAT"),
          citizenships: (p?.citizenships as string[] | null) ?? [], residency: (p?.residency as string | null) ?? null,
          familyIncomeBand: isIncomeBand(p?.family_income_band) ? p!.family_income_band : null,
          majors: p?.intended_major ? [p.intended_major as string] : [],
        },
      };
    }),
    counsellorName: once(async () => {
      const { data } = await db.from("student_profiles").select("assigned_counsellor_id").eq("user_id", studentId).maybeSingle();
      if (!data?.assigned_counsellor_id) return null;
      const { data: u } = await db.from("users").select("full_name").eq("id", data.assigned_counsellor_id).maybeSingle();
      return (u?.full_name as string | null) ?? null;
    }),
  };
}
