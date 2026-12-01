import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BasisPart, CompassContent, Riasec, UniversityLife } from "@epicenter/ai";
import { basedOn, basisText } from "../../../packages/ai/src/basis";
import { fieldMentions } from "../../../packages/ai/src/field-mentions";
import { loadAchievements, type Level } from "@/lib/achievements";
import { loadUniversityLife } from "@/lib/assessments";

// StudentContextBundle for the recommendation engine. Always read through the
// requester's own RLS-scoped client. For a student-facing bundle the visibility
// filter is ALSO explicit, so even a staff client cannot build one that
// contains a private note.

export type ContextAudience = "student" | "counsellor";

export interface StudentContextBundle {
  audience: ContextAudience;
  profile: {
    intended_major: string | null;
    career_interest: string | null;
    subjects: string[];
    hobbies: string[];
    extracurriculars: { activity?: string; role?: string }[];
    preferred_countries: string[];
    test_scores: Record<string, string | number>;
    predicted_grades?: Record<string, number>;
  } | null;
  achievements?: { title: string; level: Level; achieved_on: string | null; description: string | null }[];
  /** Their own answers about the university life they want. */
  life?: UniversityLife | null;
  priorities: { top_priority: string | null; location_pref: string | null; financial_aid_needed: boolean; culture_pref: string | null } | null;
  shortlist: { university_name: string; course: string | null; category: string | null; status: string }[];
  applications: { id: string; status: string }[];
  notes: { id: string; visibility: string; type: string; final_text: string | null }[];
  /** A student bundle only ever carries the RELEASED Compass, never the staff draft. */
  compass: CompassSignals | null;
}

export interface CompassSignals { version: number; fields: string[]; summary: string[]; themes: Riasec[] }

/** Allow-list, so an unknown level is private by default. */
export const STUDENT_VISIBLE = ["shared", "family"];

export function filterNotesForAudience<T extends { visibility: string }>(notes: T[], audience: ContextAudience): T[] {
  return audience === "counsellor" ? notes : notes.filter((n) => STUDENT_VISIBLE.includes(n.visibility));
}

export async function buildStudentContext(
  supabase: SupabaseClient, studentId: string, audience: ContextAudience,
): Promise<StudentContextBundle> {
  let notesQuery = supabase.from("notes").select("id, visibility, type, final_text").eq("student_id", studentId).order("id");
  if (audience === "student") notesQuery = notesQuery.in("visibility", STUDENT_VISIBLE);
  const compassQuery = audience === "counsellor"
    ? supabase.from("student_compass").select("version, content:counsellor_content")
    : supabase.from("compass_releases").select("version, content");
  const [profile, priorities, shortlist, applications, notes, compass, life, achievements] = await Promise.all([
    supabase.from("student_profiles")
      .select("intended_major, career_interest, subjects, hobbies, extracurriculars, preferred_countries, test_scores, predicted_grades")
      .eq("user_id", studentId).maybeSingle(),
    supabase.from("student_priorities").select("top_priority, location_pref, financial_aid_needed, culture_pref").eq("student_id", studentId).maybeSingle(),
    supabase.from("shortlist_entries").select("university_name, course, category, status").eq("student_id", studentId).order("id"),
    supabase.from("applications").select("id, status").eq("student_id", studentId).order("id"),
    notesQuery,
    compassQuery.eq("student_id", studentId).order("version", { ascending: false }).limit(1).maybeSingle(),
    loadUniversityLife(supabase, studentId),
    loadAchievements(supabase, studentId),
  ]);
  for (const r of [profile, priorities, shortlist, applications, notes, compass]) if (r.error) throw new Error(r.error.message);
  return {
    audience,
    profile: profile.data as StudentContextBundle["profile"],
    priorities: priorities.data as StudentContextBundle["priorities"],
    shortlist: (shortlist.data ?? []) as StudentContextBundle["shortlist"],
    applications: (applications.data ?? []) as StudentContextBundle["applications"],
    notes: filterNotesForAudience((notes.data ?? []) as StudentContextBundle["notes"], audience),
    life,
    achievements: achievements.map(({ title, level, achieved_on, description }) => ({ title, level, achieved_on, description })),
    compass: toCompassSignals(compass.data as { version: number; content: CompassContent } | null),
  };
}

export function toCompassSignals(row: { version: number; content: CompassContent } | null): CompassSignals | null {
  if (!row?.content) return null;
  return { version: row.version, fields: row.content.bridges.map((b) => b.name), summary: row.content.summary.map((c) => c.text), themes: [...new Set(row.content.interests.flatMap((c) => c.evidence).flatMap((e) => (/^I-[RIASEC]$/.test(e) ? [e.slice(2) as Riasec] : [])))] };
}

export function hashContext(bundle: StudentContextBundle): string {
  return createHash("sha256").update(JSON.stringify({ v: 5, bundle })).digest("hex");
}

/** What the extraction step sees. No name, email or id is included. */
export function contextToText(b: StudentContextBundle): string {
  return JSON.stringify({
    profile: b.profile, priorities: b.priorities, shortlist: b.shortlist,
    compass: b.compass?.summary ?? [], universityLife: b.life ?? null, achievements: b.achievements ?? [],
    applicationStatuses: b.applications.map((a) => a.status),
    notes: b.notes.map((n) => n.final_text).filter(Boolean),
  });
}

export function ibPredicted(scores: Record<string, string | number> | null | undefined): number | null {
  for (const [k, v] of Object.entries(scores ?? {})) {
    if (!/\bib\b/i.test(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 24 && n <= 45) return n;
  }
  return null;
}

/** Fields named in the notes the student can see, strongest first. Never credited from a private one. */
export const noteFields = (b: StudentContextBundle): string[] => fieldMentions(b.notes.filter((n) => STUDENT_VISIBLE.includes(n.visibility)).map((n) => n.final_text)).map((f) => f.name);

/** What was really read, and why it matters. Every part traces to a row in the bundle. */
export function basisFor(b: StudentContextBundle): BasisPart[] {
  const shared = b.notes.filter((n) => n.final_text && STUDENT_VISIBLE.includes(n.visibility)).length;
  return basedOn({
    student: b.audience === "student", themes: b.compass?.themes ?? [], hasCompass: Boolean(b.compass), life: b.life ?? null, major: b.profile?.intended_major ?? null,
    predicted: b.profile?.predicted_grades ?? {}, ibTotal: ibPredicted(b.profile?.test_scores), activities: (b.profile?.extracurriculars ?? []).flatMap((a) => (a.activity?.trim() ? [a.activity.trim()] : [])),
    achievements: (b.achievements ?? []).map((a) => a.title), notes: shared, privateNotes: b.notes.filter((n) => n.final_text).length - shared, noteFields: noteFields(b),
  });
}
export const describeBasis = (b: StudentContextBundle) => basisText(basisFor(b));
