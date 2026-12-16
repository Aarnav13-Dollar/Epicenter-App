import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  activityFields, explainFits, extractPreferences, fieldMentions, FIELDS, logAiAction, rankFits, scoreUniversityFit, traceFit,
  type BasisPart, type ExtractedPreferences, type FitStudent, type InputCategory, type FitExplanation, type FitPreferences, type FitResult,
} from "@epicenter/ai";
import {
  activityTexts, basisFor, buildStudentContext, contextToText, describeBasis, hashContext, ibPredicted, STUDENT_VISIBLE,
  type ContextAudience, type StudentContextBundle,
} from "@/lib/student-context";
import { loadUniversities, type UniversityView } from "@/lib/university-data";

export type RunResult = FitResult & { explanation: FitExplanation | null; trace?: Partial<Record<InputCategory, number>> };
export interface RecommendationRun { basis: string; parts?: BasisPart[]; aiUsed: boolean; results: RunResult[] }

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
export const toFitStudent = (b: StudentContextBundle, ai: ExtractedPreferences | null = null): FitStudent => ({ ibPredicted: ibPredicted(b.profile?.test_scores), predicted: b.profile?.predicted_grades ?? {}, preferences: mergePreferences(b, ai) });

export async function readRun(supabase: SupabaseClient, studentId: string, audience: ContextAudience) {
  const { data } = await supabase.from("recommendation_runs")
    .select("context_hash, basis, results, created_at")
    .eq("student_id", studentId).eq("audience", audience).maybeSingle();
  if (!data) return null;
  const basis = data.basis as { text: string; aiUsed: boolean; parts?: BasisPart[]; aiTriedAt?: string | null };
  return {
    hash: data.context_hash as string, createdAt: data.created_at as string, aiTriedAt: basis.aiTriedAt ?? null,
    run: { basis: basis.text, parts: basis.parts, aiUsed: basis.aiUsed, results: data.results as RunResult[] } as RecommendationRun,
  };
}

/** Deterministic and quick. `ai` adds wording and fills gaps, and is only ever a second pass. */
export async function computeRun(
  supabase: SupabaseClient, studentId: string, audience: ContextAudience, actorId: string, opts: { ai?: boolean } = {},
): Promise<RecommendationRun> {
  const bundle = await buildStudentContext(supabase, studentId, audience);
  const hash = hashContext(bundle);
  const [cached, universities] = await Promise.all([readRun(supabase, studentId, audience), loadUniversities(supabase)]);
  const fresh = cached && cached.hash === hash ? cached : null;
  const triedLately = fresh?.aiTriedAt && Date.now() - Date.parse(fresh.aiTriedAt) < AI_RETRY_MS;
  if (fresh && (!opts.ai || fresh.run.aiUsed || triedLately)) return fresh.run;

  const ai = opts.ai ? await extractPreferences(contextToText(bundle)) : null;
  const student = toFitStudent(bundle, ai);
  const scored = rankFits(universities.map((u: UniversityView) => scoreUniversityFit(student, u)), "matches");
  const byId = new Map(universities.map((u) => [u.id, u]));
  const explanations = ai
    ? await explainFits(scored.slice(0, EXPLAIN_TOP).map((r) => ({ id: r.universityId, name: byId.get(r.universityId)!.name, reasons: r.reasons })))
    : {};
  const run: RecommendationRun = {
    basis: describeBasis(bundle), parts: basisFor(bundle), aiUsed: Object.keys(explanations).length > 0,
    results: scored.map((r) => ({ ...r, explanation: explanations[r.universityId] ?? null, trace: traceFit(student, byId.get(r.universityId)!) })),
  };

  const { error } = await supabase.from("recommendation_runs").upsert({
    student_id: studentId, audience, context_hash: hash, created_at: new Date().toISOString(),
    basis: { text: run.basis, parts: run.parts, aiUsed: run.aiUsed, aiTriedAt: opts.ai ? new Date().toISOString() : null }, results: run.results,
  }, { onConflict: "student_id,audience" });
  if (error) Sentry.captureException(new Error(error.message), { tags: { ai_feature: "university_recommendation_cache" } });
  if (opts.ai) try {
    await logAiAction(supabase, {
      feature: "university_recommendation", studentId, actorId, inputRef: `${audience}:${hash.slice(0, 16)}`,
      outputText: JSON.stringify({ aiUsed: run.aiUsed, top: scored.slice(0, EXPLAIN_TOP).map((r) => [byId.get(r.universityId)!.name, r.fitPct, r.band]) }),
    });
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "university_recommendation_log" } });
  }
  return run;
}
