import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompassContent } from "@epicenter/ai";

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
  } | null;
  priorities: { top_priority: string | null; location_pref: string | null; financial_aid_needed: boolean; culture_pref: string | null } | null;
  shortlist: { university_name: string; course: string | null; category: string | null; status: string }[];
  applications: { id: string; status: string }[];
  notes: { id: string; visibility: string; type: string; final_text: string | null }[];
  /** A student bundle only ever carries the RELEASED Compass, never the staff draft. */
  compass: CompassSignals | null;
}

export interface CompassSignals { version: number; fields: string[]; summary: string[] }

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
  const [profile, priorities, shortlist, applications, notes, compass] = await Promise.all([
    supabase.from("student_profiles")
      .select("intended_major, career_interest, subjects, hobbies, extracurriculars, preferred_countries, test_scores")
      .eq("user_id", studentId).maybeSingle(),
    supabase.from("student_priorities").select("top_priority, location_pref, financial_aid_needed, culture_pref").eq("student_id", studentId).maybeSingle(),
    supabase.from("shortlist_entries").select("university_name, course, category, status").eq("student_id", studentId).order("id"),
    supabase.from("applications").select("id, status").eq("student_id", studentId).order("id"),
    notesQuery,
    compassQuery.eq("student_id", studentId).order("version", { ascending: false }).limit(1).maybeSingle(),
  ]);
  for (const r of [profile, priorities, shortlist, applications, notes, compass]) if (r.error) throw new Error(r.error.message);
  return {
    audience,
    profile: profile.data as StudentContextBundle["profile"],
    priorities: priorities.data as StudentContextBundle["priorities"],
    shortlist: (shortlist.data ?? []) as StudentContextBundle["shortlist"],
    applications: (applications.data ?? []) as StudentContextBundle["applications"],
    notes: filterNotesForAudience((notes.data ?? []) as StudentContextBundle["notes"], audience),
    compass: toCompassSignals(compass.data as { version: number; content: CompassContent } | null),
  };
}

export function toCompassSignals(row: { version: number; content: CompassContent } | null): CompassSignals | null {
  if (!row?.content) return null;
  return { version: row.version, fields: row.content.bridges.map((b) => b.name), summary: row.content.summary.map((c) => c.text) };
}

export function hashContext(bundle: StudentContextBundle): string {
  return createHash("sha256").update(JSON.stringify({ v: 3, bundle })).digest("hex");
}

/** What the extraction step sees. No name, email or id is included. */
export function contextToText(b: StudentContextBundle): string {
  return JSON.stringify({
    profile: b.profile, priorities: b.priorities, shortlist: b.shortlist,
    compass: b.compass?.summary ?? [],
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

export function describeBasis(b: StudentContextBundle, notesRead: boolean): string {
  const shared = b.notes.filter((n) => STUDENT_VISIBLE.includes(n.visibility)).length;
  const priv = b.notes.length - shared;
  const s = (n: number, w: string) => `${n} ${w} ${n === 1 ? "note" : "notes"}`;
  const parts = [b.audience === "student" ? "your profile" : "student profile"];
  parts.push(ibPredicted(b.profile?.test_scores) !== null ? "IB prediction" : "no IB prediction yet");
  if (b.priorities) parts.push("list priorities");
  if (b.compass) parts.push(b.audience === "student" ? "your Compass" : "Student Compass");
  if (notesRead && shared) parts.push(s(shared, "shared"));
  if (notesRead && priv) parts.push(s(priv, "private"));
  if (!notesRead && b.notes.length) parts.push("notes not read this time (AI unavailable)");
  return `Based on: ${parts.join(", ")}`;
}
