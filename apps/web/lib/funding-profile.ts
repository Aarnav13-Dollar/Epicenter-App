// Stage 17: the funding answers on student_profiles (migration 0094). Pure parser,
// shared by the server action and its tests. The UI (Phase 2) posts a form with:
//   citizenships (repeatable), residency, family_income_band, prestige_priority, career_goal
// A field that is absent from the form is left unchanged; an empty one is cleared.
import { CITIZENSHIP_STATUSES, isIncomeBand, PRESTIGE_PRIORITIES, type IncomeBand, type PrestigePriority } from "@epicenter/ai";

export interface FundingProfileUpdate {
  citizenships?: string[];
  residency?: string | null;
  family_income_band?: IncomeBand | null;
  prestige_priority?: PrestigePriority | null;
  /** Stored in career_interest: one column for the career goal. */
  career_interest?: string | null;
}

const clean = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const STATUS = new Map(CITIZENSHIP_STATUSES.map((s) => [s.toLowerCase(), s]));

export function parseFundingProfile(form: FormData): { update: FundingProfileUpdate } | { error: string } {
  const update: FundingProfileUpdate = {};
  if (form.has("citizenships")) {
    const seen = new Map<string, string>();
    for (const raw of form.getAll("citizenships")) {
      const v = clean(raw); if (!v) continue;
      if (v.length > 80) return { error: "That citizenship is too long." };
      seen.set(v.toLowerCase(), STATUS.get(v.toLowerCase()) ?? v);
    }
    if (seen.size > 6) return { error: "Choose up to six citizenships or statuses." };
    update.citizenships = [...seen.values()];
  }
  if (form.has("residency")) {
    const v = clean(form.get("residency"));
    if (v && (v.length < 2 || v.length > 80)) return { error: "Choose the country you live in." };
    update.residency = v || null;
  }
  if (form.has("family_income_band")) {
    const v = clean(form.get("family_income_band"));
    if (v && !isIncomeBand(v)) return { error: "Choose one of the income options." };
    update.family_income_band = (v || null) as IncomeBand | null;
  }
  if (form.has("prestige_priority")) {
    const v = clean(form.get("prestige_priority"));
    if (v && !PRESTIGE_PRIORITIES.includes(v as PrestigePriority)) return { error: "Choose low, medium or high." };
    update.prestige_priority = (v || null) as PrestigePriority | null;
  }
  if (form.has("career_goal")) {
    const v = clean(form.get("career_goal"));
    if (v.length > 200) return { error: "Keep the career goal under 200 characters." };
    update.career_interest = v || null;
  }
  return { update };
}
