// Eval adapter: university recommendations (../os/evals/recommendations).
// scoreUniversityFit + rankFits ("matches", the app's default) over each case's
// candidates, with the app's university profiles (loadUniversities, read-only).
// Candidate names are matched the way Demis matches a named university (matchUniversity).
// Output: { id: { ranking, missing, ignored_inputs, funding_notes: {}, questions: [] } }
// funding_notes and questions stay empty: the engine has no scholarship or eligibility logic yet.
import { loadUniversities } from "../../apps/web/lib/university-data";
import { matchUniversity } from "../../packages/ai/src/chat-intent";
import { rankFits, scoreUniversityFit, type FitPreferences, type FitStudent } from "../../packages/ai/src/score-university-fit";
import type { UniversityLife } from "../../packages/ai/src/university-life";
import { readCases, run, studentClient, writeOut } from "./_shared";

type CaseStudent = {
  ibPredicted: number | null; predicted: Record<string, number>; majors: string[]; countries: string[]; life: UniversityLife | null;
  [other: string]: unknown;
};
type Case = { id: string; student: CaseStudent; candidates: string[] };

/** The case fields FitStudent is built from; every other student field is reported as ignored. */
const USED = new Set(["ibPredicted", "predicted", "majors", "countries", "life"]);
const SETTING: Record<string, FitPreferences["setting"]> = { big_city: "urban", mid_city: "urban", campus_town: "suburban", small_town: "rural" };

function toFitStudent(s: CaseStudent): FitStudent {
  const life = s.life ?? null;
  return {
    ibPredicted: s.ibPredicted,
    predicted: s.predicted ?? {},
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
  const universities = await loadUniversities(await studentClient());
  if (!universities.length) throw new Error("no universities returned (sign-in or RLS problem)");
  const refs = universities.map((u) => ({ id: u.id, name: u.name }));
  const byId = new Map(universities.map((u) => [u.id, u]));
  const out: Record<string, unknown> = {};
  for (const c of readCases<Case>()) {
    const student = toFitStudent(c.student);
    const missing: string[] = [];
    const nameById = new Map<string, string>();
    for (const name of c.candidates) {
      const hit = matchUniversity(name, refs);
      if (!hit || nameById.has(hit.id)) missing.push(name);
      else nameById.set(hit.id, name);
    }
    const ranked = rankFits([...nameById.keys()].map((id) => scoreUniversityFit(student, byId.get(id)!)), "matches");
    out[c.id] = {
      ranking: ranked.map((r) => nameById.get(r.universityId)!),
      missing,
      ignored_inputs: Object.keys(c.student).filter((k) => !USED.has(k)),
      funding_notes: {},
      questions: [],
    };
  }
  writeOut(out);
});
