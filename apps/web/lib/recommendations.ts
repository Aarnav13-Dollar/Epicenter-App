import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  explainFits, extractPreferences, logAiAction, rankFits, scoreUniversityFit,
  type ExtractedPreferences, type FitExplanation, type FitPreferences, type FitResult,
} from "@epicenter/ai";
import {
  buildStudentContext, contextToText, describeBasis, hashContext, ibPredicted,
  type ContextAudience, type StudentContextBundle,
} from "@/lib/student-context";
import { loadUniversities, type UniversityView } from "@/lib/university-data";

export type RunResult = FitResult & { explanation: FitExplanation | null };
export interface RecommendationRun { basis: string; aiUsed: boolean; results: RunResult[] }

const EXPLAIN_TOP = 8;
const AI_RETRY_MS = 10 * 60_000;

export function mergePreferences(b: StudentContextBundle, ai: ExtractedPreferences | null): FitPreferences {
  const p = b.profile;
  const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => Boolean(x?.trim())))];
  // What the student explicitly recorded wins; extraction only fills gaps.
  const majors = uniq([p?.intended_major]);
  const countries = uniq(p?.preferred_countries ?? []);
  const location = b.priorities?.location_pref ?? "";
  return {
    majors: majors.length ? majors : (ai?.majors ?? []),
    countries: countries.length ? countries : (ai?.countries ?? []),
    setting: /\b(big )?cit(y|ies)\b|urban/i.test(location) ? "urban" : (ai?.setting ?? null),
    budgetSensitive: Boolean(b.priorities?.financial_aid_needed) || Boolean(ai?.budgetSensitive),
    smallClasses: /small/i.test(b.priorities?.culture_pref ?? "") || Boolean(ai?.smallClasses),
    // Bridge fields from the Compass count as interests (exploration, so they
    // carry the small signals weight and never replace the stated major).
    noteInterests: uniq([...(ai?.noteInterests ?? []), ...(b.compass?.fields ?? [])]),
  };
}

export async function readRun(supabase: SupabaseClient, studentId: string, audience: ContextAudience) {
  const { data } = await supabase.from("recommendation_runs")
    .select("context_hash, basis, results, created_at")
    .eq("student_id", studentId).eq("audience", audience).maybeSingle();
  if (!data) return null;
  const basis = data.basis as { text: string; aiUsed: boolean };
  return {
    hash: data.context_hash as string, createdAt: data.created_at as string,
    run: { basis: basis.text, aiUsed: basis.aiUsed, results: data.results as RunResult[] } as RecommendationRun,
  };
}

export async function computeRun(
  supabase: SupabaseClient, studentId: string, audience: ContextAudience, actorId: string,
): Promise<RecommendationRun> {
  const bundle = await buildStudentContext(supabase, studentId, audience);
  const hash = hashContext(bundle);
  const cached = await readRun(supabase, studentId, audience);
  if (cached && cached.hash === hash &&
      (cached.run.aiUsed || Date.now() - Date.parse(cached.createdAt) < AI_RETRY_MS)) return cached.run;

  const universities = await loadUniversities(supabase);
  const ai = await extractPreferences(contextToText(bundle));
  const preferences = mergePreferences(bundle, ai);
  const student = { ibPredicted: ibPredicted(bundle.profile?.test_scores), preferences };
  const scored = rankFits(universities.map((u: UniversityView) => scoreUniversityFit(student, u)), "matches");
  const byId = new Map(universities.map((u) => [u.id, u]));
  const explanations = ai
    ? await explainFits(scored.slice(0, EXPLAIN_TOP).map((r) => ({ id: r.universityId, name: byId.get(r.universityId)!.name, reasons: r.reasons })))
    : {};
  const run: RecommendationRun = {
    basis: describeBasis(bundle, ai !== null),
    aiUsed: ai !== null,
    results: scored.map((r) => ({ ...r, explanation: explanations[r.universityId] ?? null })),
  };

  const { error } = await supabase.from("recommendation_runs").upsert({
    student_id: studentId, audience, context_hash: hash, created_at: new Date().toISOString(),
    basis: { text: run.basis, aiUsed: run.aiUsed }, results: run.results,
  }, { onConflict: "student_id,audience" });
  if (error) Sentry.captureException(new Error(error.message), { tags: { ai_feature: "university_recommendation_cache" } });
  try {
    await logAiAction(supabase, {
      feature: "university_recommendation", studentId, actorId, inputRef: `${audience}:${hash.slice(0, 16)}`,
      outputText: JSON.stringify({ aiUsed: run.aiUsed, top: scored.slice(0, EXPLAIN_TOP).map((r) => [byId.get(r.universityId)!.name, r.fitPct, r.band]) }),
    });
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "university_recommendation_log" } });
  }
  return run;
}
