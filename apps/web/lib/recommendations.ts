import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  activityFields, explainFits, extractPreferences, fieldMentions, FIELDS, logAiAction, recommend, traceFit,
  type BasisPart, type ExtractedPreferences, type FitStudent, type InputCategory, type FitExplanation, type FitPreferences, type FitResult,
  type FitUniversity, type FundingNote, type FundingQuestion, type FundingRoute,
} from "@epicenter/ai";
import {
  activityTexts, basisFor, buildStudentContext, contextToText, describeBasis, hashContext, ibPredicted, STUDENT_VISIBLE,
  type ContextAudience, type StudentContextBundle,
} from "@/lib/student-context";
import { loadFundingReference, loadUniversities, toFitUniversity, type FundingReference } from "@/lib/university-data";

export type RunResult = FitResult & { explanation: FitExplanation | null; trace?: Partial<Record<InputCategory, number>> };
export interface RunFunding { notes: FundingNote[]; questions: FundingQuestion[]; external: FundingRoute[] }
/** `funding` is set from Stage 17 on; each result also carries `label`, `funding` and `fundingQuestions`. */
export interface RecommendationRun { basis: string; parts?: BasisPart[]; aiUsed: boolean; results: RunResult[]; funding?: RunFunding }

const EXPLAIN_TOP = 8;
const AI_RETRY_MS = 10 * 60_000;

export function mergePreferences(b: StudentContextBundle, ai: ExtractedPreferences | null): FitPreferences {
  const p = b.profile;
  const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => Boolean(x?.trim())))];
  // What the student explicitly recorded wins; extraction only fills gaps.
  const majors = uniq([p?.intended_major]);
  const countries = uniq(p?.preferred_countries ?? []);
  const location = b.priorities?.location_pref ?? "";
  const asked = Boolean(b.life?.setting);
  const texts = (visible: boolean) => b.notes.filter((n) => STUDENT_VISIBLE.includes(n.visibility) === visible).map((n) => n.final_text);
  const you = b.audience === "student";
  const names = (f: { name: string }[]) => f.map((x) => x.name);
  // Stage 16 B: every visible student_activities row, read in full (title, role,
  // organisation, description), by the same rules as achievements.
  const acts = activityTexts(b);
  const wins = (b.achievements ?? []).map((a) => `${a.title} ${a.description ?? ""}`);
  return {
    majors: majors.length ? majors : (ai?.majors ?? []),
    countries: countries.length ? countries : (ai?.countries ?? []),
    // The direct question, once answered, replaces the free-text guess.
    setting: asked ? null : /\b(big )?cit(y|ies)\b|urban/i.test(location) ? "urban" : (ai?.setting ?? null),
    budgetSensitive: Boolean(b.priorities?.financial_aid_needed) || Boolean(ai?.budgetSensitive),
    smallClasses: /small/i.test(b.priorities?.culture_pref ?? "") || Boolean(ai?.smallClasses),
    noteInterests: uniq(ai?.noteInterests ?? []),
    life: b.life ?? null,
    signals: ([
      { source: "compass", label: `${you ? "your" : "the"} Compass points to`, fields: uniq([...(b.compass?.fields ?? []), ...themeFields(b.compass?.themes ?? [])]) },
      { source: "activities", label: `${you ? "your" : "their"} activities connect with`, fields: names([...new Set([...activityFields(acts), ...fieldMentions(acts)])]) },
      { source: "achievements", label: `${you ? "your" : "their"} achievements connect with`, fields: names([...new Set([...activityFields(wins), ...fieldMentions(wins)])]) },
      { source: "notes", label: "the meeting notes mention", fields: names(fieldMentions(texts(true))) },
      { source: "private_notes", label: "a counsellor-only note mentions", fields: names(fieldMentions(texts(false))) },
    ] satisfies NonNullable<FitPreferences["signals"]>).filter((x) => x.fields.length),
  };
}
/** Interest themes as course names, only when at least two letters of a field's code are strong. */
const themeFields = (themes: string[]) => (themes.length < 2 ? [] : FIELDS.filter((f) => themes.includes(f.code[0]) && themes.includes(f.code[1])).map((f) => f.name));
/** A score under a key that names the test exactly (so "PSAT" is never read as the SAT). */
export function testScore(scores: Record<string, string | number> | null | undefined, test: "SAT" | "ACT"): number | null {
  const [lo, hi] = test === "SAT" ? [400, 1600] : [1, 36];
  for (const [k, v] of Object.entries(scores ?? {})) {
    if (!new RegExp(`^\\s*${test}\\b`, "i").test(k) || /subject|math|reading|writing|english|science/i.test(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= lo && n <= hi) return n;
  }
  return null;
}

export const toFitStudent = (b: StudentContextBundle, ai: ExtractedPreferences | null = null, today?: string): FitStudent => {
  const p = b.profile;
  return {
    ibPredicted: ibPredicted(p?.test_scores), predicted: p?.predicted_grades ?? {}, preferences: mergePreferences(b, ai),
    // Stage 17. Nothing here is inferred: each is the student's own answer, or unknown.
    sat: testScore(p?.test_scores, "SAT"), act: testScore(p?.test_scores, "ACT"), testsOnRecord: Object.keys(p?.test_scores ?? {}),
    prestigePriority: p?.prestige_priority ?? null, careerGoal: p?.career_interest ?? null,
    aidNeeded: Boolean(b.priorities?.financial_aid_needed),
    citizenships: p?.citizenships ?? [], residency: p?.residency ?? null, familyIncomeBand: p?.family_income_band ?? null,
    ...(today ? { today } : {}),
  };
};

export async function readRun(supabase: SupabaseClient, studentId: string, audience: ContextAudience) {
  const { data } = await supabase.from("recommendation_runs")
    .select("context_hash, basis, results, created_at")
    .eq("student_id", studentId).eq("audience", audience).maybeSingle();
  if (!data) return null;
  const basis = data.basis as { text: string; aiUsed: boolean; parts?: BasisPart[]; aiTriedAt?: string | null; funding?: RunFunding };
  return {
    hash: data.context_hash as string, createdAt: data.created_at as string, aiTriedAt: basis.aiTriedAt ?? null,
    run: { basis: basis.text, parts: basis.parts, aiUsed: basis.aiUsed, results: data.results as RunResult[], funding: basis.funding } as RecommendationRun,
  };
}

/** Changes whenever verified funding or exam data changes, so cached runs refresh. */
const referenceStamp = (ref: FundingReference, unis: FitUniversity[]) => JSON.stringify([
  ref.scholarships.map((x) => [x.id, x.checkedOn, x.deadline ?? null]),
  [...ref.aid.entries()].map(([id, a]) => [id, a.checkedOn, a.needBlindInternational, a.meetsFullNeedInternational, a.meetsFullNeedDomestic]),
  unis.map((u) => [u.id, (u.entranceExams ?? []).length, u.tuition, u.schoolType ?? null]),
]);

/** Deterministic and quick. `ai` adds wording and fills gaps, and is only ever a second pass. */
export async function computeRun(
  supabase: SupabaseClient, studentId: string, audience: ContextAudience, actorId: string, opts: { ai?: boolean } = {},
): Promise<RecommendationRun> {
  const bundle = await buildStudentContext(supabase, studentId, audience);
  const [cached, views, fundingRef] = await Promise.all([readRun(supabase, studentId, audience), loadUniversities(supabase), loadFundingReference(supabase)]);
  const universities = views.map((u) => toFitUniversity(u, fundingRef));
  const hash = hashContext(bundle, referenceStamp(fundingRef, universities));
  const fresh = cached && cached.hash === hash ? cached : null;
  const triedLately = fresh?.aiTriedAt && Date.now() - Date.parse(fresh.aiTriedAt) < AI_RETRY_MS;
  if (fresh && (!opts.ai || fresh.run.aiUsed || triedLately)) return fresh.run;

  const ai = opts.ai ? await extractPreferences(contextToText(bundle)) : null;
  const student = toFitStudent(bundle, ai, new Date().toISOString().slice(0, 10));
  const rec = recommend(student, universities, { externalSchemes: fundingRef.scholarships });
  const scored = rec.results;
  const byId = new Map(universities.map((u) => [u.id, u]));
  const explanations = ai
    ? await explainFits(scored.slice(0, EXPLAIN_TOP).map((r) => ({ id: r.universityId, name: byId.get(r.universityId)!.name!, reasons: r.reasons })))
    : {};
  const run: RecommendationRun = {
    basis: describeBasis(bundle), parts: basisFor(bundle), aiUsed: Object.keys(explanations).length > 0,
    results: scored.map((r) => ({ ...r, explanation: explanations[r.universityId] ?? null, trace: traceFit(student, byId.get(r.universityId)!) })),
    funding: { notes: rec.fundingNotes, questions: rec.questions, external: rec.externalRoutes },
  };

  const { error } = await supabase.from("recommendation_runs").upsert({
    student_id: studentId, audience, context_hash: hash, created_at: new Date().toISOString(),
    basis: { text: run.basis, parts: run.parts, aiUsed: run.aiUsed, aiTriedAt: opts.ai ? new Date().toISOString() : null, funding: run.funding }, results: run.results,
  }, { onConflict: "student_id,audience" });
  if (error) Sentry.captureException(new Error(error.message), { tags: { ai_feature: "university_recommendation_cache" } });
  if (opts.ai) try {
    await logAiAction(supabase, {
      feature: "university_recommendation", studentId, actorId, inputRef: `${audience}:${hash.slice(0, 16)}`,
      outputText: JSON.stringify({ aiUsed: run.aiUsed, top: scored.slice(0, EXPLAIN_TOP).map((r) => [byId.get(r.universityId)!.name!, r.fitPct, r.band]) }),
    });
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "university_recommendation_log" } });
  }
  return run;
}
