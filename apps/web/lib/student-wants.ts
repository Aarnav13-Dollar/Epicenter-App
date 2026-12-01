import { lifePills, type UniversityLife } from "../../../packages/ai/src/university-life";

export interface WantsInput { life: UniversityLife | null; countries: string[]; major: string | null; priorities: { top_priority: string | null; location_pref: string | null; financial_aid_needed: boolean; culture_pref: string | null } | null; suggested: string[] }
const SHORT: Record<string, string> = { "United Kingdom": "UK", "United States": "US", "United Arab Emirates": "UAE" };
export interface Want { text: string; from: string }
/** Only what the student said themselves, each with where they said it. Nothing inferred. */
export function studentWants(w: WantsInput): Want[] {
  const out: Want[] = []; const add = (text: string | null | undefined, from: string) => { const t = text?.trim(); if (t && !out.some((o) => o.text.toLowerCase() === t.toLowerCase())) out.push({ text: t, from }); };
  add(w.major, "Profile");
  for (const p of w.life ? lifePills(w.life) : []) add(p, "University and life");
  for (const c of w.countries) add(SHORT[c] ?? c, "Profile");
  if (w.priorities?.financial_aid_needed) add("Needs financial aid", "List priorities");
  // A short stated priority fits a pill; a paragraph does not.
  for (const t of [w.priorities?.top_priority, w.life?.setting ? null : w.priorities?.location_pref, w.priorities?.culture_pref]) if (t && t.trim().length <= 48) add(t, "List priorities");
  for (const u of w.suggested.slice(0, 3)) add(`Suggested ${u}`, "Their own suggestion");
  return out;
}
