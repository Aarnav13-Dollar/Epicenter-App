// Eval adapter: university recommendations (../os/evals/recommendations).
// The app's own recommend() (scoreUniversityFit + rankFits "matches", plus Stage 17
// funding: eligibility first, questions when unknown) over each case's candidates,
// with the app's university profiles and the verified funding dataset (read-only).
// Candidate names are matched the way Demis matches a named university (matchUniversity).
// Output: { id: { ranking, missing, ignored_inputs, funding_notes: {name: note}, questions: [text] } }
import { loadFundingReference, loadUniversities, toFitUniversity } from "../../apps/web/lib/university-data";
import { matchUniversity } from "../../packages/ai/src/chat-intent";
import { recommend, type FitPreferences, type FitStudent } from "../../packages/ai/src/score-university-fit";
import type { IncomeBand, PrestigePriority } from "../../packages/ai/src/funding";
import type { UniversityLife } from "../../packages/ai/src/university-life";
import { readCases, run, studentClient, writeOut } from "./_shared";

type CaseStudent = {
  ibPredicted: number | null; predicted: Record<string, number>; majors: string[]; countries: string[]; life: UniversityLife | null;
  sat?: number | null; prestige?: string | null; scholarship_needed?: boolean | null; career_goal?: string | null;
  citizenships?: string[] | null; family_income_band?: string | null;
  [other: string]: unknown;
};
type Case = { id: string; student: CaseStudent; candidates: string[] };

/** The case fields FitStudent is built from; any other student field is reported as ignored. */
const USED = new Set(["ibPredicted", "predicted", "majors", "countries", "life", "sat", "prestige", "scholarship_needed", "career_goal", "citizenships", "family_income_band"]);
const SETTING: Record<string, FitPreferences["setting"]> = { big_city: "urban", mid_city: "urban", campus_town: "suburban", small_town: "rural" };
const PRESTIGE: Record<string, PrestigePriority> = { "not important": "low", somewhat: "medium", "very important": "high" };
/**
 * The eval's own income words, mapped onto the app's bands. "low" is read as the
 * lowest band; "not needed", "unknown" and null carry no band (unknown to the
 * engine, which asks when it matters). Adapter assumption, not product logic.
 */
const INCOME: Record<string, IncomeBand | null> = { low: "under_10k", "not needed": null, unknown: null };

function toFitStudent(s: CaseStudent): FitStudent {
  const life = s.life ?? null;
  return {
    ibPredicted: s.ibPredicted,
    predicted: s.predicted ?? {},
    sat: s.sat ?? null,
    prestigePriority: s.prestige ? PRESTIGE[s.prestige] ?? null : null,
    careerGoal: s.career_goal ?? null,
    aidNeeded: Boolean(s.scholarship_needed),
    citizenships: s.citizenships ?? [],
    residency: null,
    familyIncomeBand: s.family_income_band ? INCOME[s.family_income_band] ?? null : null,
    preferences: {
      majors: s.majors ?? [],
      countries: s.countries ?? [],
      setting: (life?.setting && SETTING[life.setting]) || null,
      budgetSensitive: life?.budget === "under_15k" || life?.budget === "under_30k",
      smallClasses: life?.size === "small" || life?.teaching === "discussion",
      noteInterests: [],
      life,
    },
  };
}

run(async () => {
  const db = await studentClient();
  const [views, ref] = await Promise.all([loadUniversities(db), loadFundingReference(db)]);
  if (!views.length) throw new Error("no universities returned (sign-in or RLS problem)");
  const refs = views.map((u) => ({ id: u.id, name: u.name }));
  const byId = new Map(views.map((u) => [u.id, toFitUniversity(u, ref)]));
  const out: Record<string, unknown> = {};
  for (const c of readCases<Case>()) {
    const missing: string[] = [];
    const nameById = new Map<string, string>();
    for (const name of c.candidates) {
      const hit = matchUniversity(name, refs);
      if (!hit || nameById.has(hit.id)) missing.push(name);
      else nameById.set(hit.id, name);
    }
    const rec = recommend(toFitStudent(c.student), [...nameById.keys()].map((id) => byId.get(id)!), { mode: "matches", externalSchemes: ref.scholarships });
    const funding_notes: Record<string, string> = {};
    for (const n of rec.fundingNotes) {
      const name = nameById.get(n.universityId);
      if (name) funding_notes[name] = funding_notes[name] ? `${funding_notes[name]}; ${n.route}: ${n.qualifiesBecause}` : `${n.route}: ${n.qualifiesBecause}`;
    }
    out[c.id] = {
      ranking: rec.results.map((r) => nameById.get(r.universityId)!),
      missing,
      ignored_inputs: Object.keys(c.student).filter((k) => !USED.has(k)),
      funding_notes,
      questions: rec.questions.map((q) => q.text),
    };
  }
  writeOut(out);
});
