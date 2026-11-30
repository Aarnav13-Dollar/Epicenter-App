import type { SupabaseClient } from "@supabase/supabase-js";
import { studentStage, type Stage } from "../../../packages/ai/src/profile-plan";
import { todayIST } from "./opportunity-view";

export interface FamilyView {
  student: { name: string | null; grade: number | null; major: string | null; countries: string[] };
  plan: { title: string; date: string | null; dateKind: "deadline" | "expected" | "suggested"; hours: number; vertical: string; reasons: string[] }[];
  deadlines: { title: string; date: string; status: string }[];
  shortlist: { university: string; course: string | null; country: string | null; category: "reach" | "target" | "safety" | null; deadline: string | null; application: string | null; decision: string | null }[];
  reports: { id: string; month: string; body: string; ai_used: boolean; facts: { next?: { title: string; date: string | null }[] } }[];
  notes: { id: string; text: string; ai_cleaned: boolean; created_at: string }[];
  meetings: { starts_at: string }[];
  documents: { id: string; path: string; uploaded_at: string; url?: string | null }[];
  compass: string[] | null;
}
/** One function for both the parent page and the student's preview, so they cannot differ. */
export async function loadFamilyView(db: SupabaseClient, studentId: string): Promise<{ view: FamilyView; stage: Stage; phase: string } | null> {
  const { data, error } = await db.rpc("family_view", { target: studentId });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const view = data as FamilyView;
  if (view.documents.length) {
    const { data: signed } = await db.storage.from("documents").createSignedUrls(view.documents.map((d) => d.path), 3600);
    view.documents = view.documents.map((d) => ({ ...d, url: signed?.find((s) => s.path === d.path)?.signedUrl ?? null }));
  }
  return { view, stage: studentStage(view.student.grade, view.student.countries ?? [], todayIST(), view.shortlist.filter((s) => s.application).map((s) => ({ status: s.application!, uk: /kingdom/i.test(s.country ?? ""), university: s.university }))), phase: phaseOf(view) };
}
export function phaseOf(v: Pick<FamilyView, "shortlist">): string {
  const a = v.shortlist.map((s) => s.application).filter(Boolean);
  if (v.shortlist.some((s) => s.decision === "accepted")) return "place accepted";
  if (a.includes("offer_received")) return "deciding between offers";
  if (a.length && a.every((s) => s !== "preparing")) return "applications submitted, waiting for decisions";
  if (a.length) return "preparing applications";
  return v.shortlist.length ? "building a university list" : "exploring universities";
}
export interface Child { student_id: string; first_name: string; consented: boolean }
