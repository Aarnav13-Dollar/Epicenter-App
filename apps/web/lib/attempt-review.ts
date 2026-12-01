import type { Assessment, Attempt, Item } from "./assessments";

export interface AttemptResult { attempt_id: string; assessment_key: string; scores: Record<string, { raw: number; max: number; items: number }> }
const THEME: Record<string, string> = { R: "hands-on", I: "investigating", A: "creating", S: "helping", E: "leading", C: "organising" };
const AREA: Record<string, string> = { verbal: "verbal", numerical: "number and letter patterns", matrix: "abstract patterns", spatial: "3D shapes" };

/** One honest line per attempt. Only what this attempt measured: no norms, no levels. */
export function resultLine(kind: Assessment["kind"], key: string, r?: AttemptResult): string {
  if (!r) return "Finished";
  const s = Object.entries(r.scores);
  if (kind === "timed_choice") return `${s.reduce((n, [, v]) => n + v.raw, 0)} of ${s.reduce((n, [, v]) => n + v.max, 0)} right (${s.map(([k, v]) => `${AREA[k] ?? k} ${v.raw} of ${v.max}`).join(", ")})`;
  if (key === "interests") {
    const top = [...s].sort((a, b) => b[1].raw - a[1].raw).filter(([, v]) => v.raw > 0).slice(0, 3);
    return top.length ? `Most chosen: ${top.map(([k, v]) => `${THEME[k] ?? k} (${v.raw} of ${v.max})`).join(", ")}` : "No activities chosen";
  }
  if (key === "university_life") return "Your answers shape your Compass, your plan and your university matches";
  return "Finished";
}
export const attemptsFor = (attempts: Attempt[], assessmentId: string) => attempts.filter((a) => a.assessment_id === assessmentId && a.status === "complete" && a.completed_at);
/** What the student chose, in words. Null when left blank. */
export function answerLabel(i: Pick<Item, "options">, kind: Assessment["kind"], value: string | undefined): string | null {
  if (!value?.trim()) return null;
  if (kind === "checklist") return value === "yes" ? "Yes, I'd like to" : "Not chosen";
  return i.options.find((o) => o.value === value)?.label ?? value;
}
