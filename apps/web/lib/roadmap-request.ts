// Stage 16 Agent C (item 8): a student asks for a personalised roadmap. Pure parts
// only, unit-tested: checking the goal (the essay guard runs first, before anything
// is stored) and the fallback draft for a record too thin for the rules to plan from.
import { isGhostwritingRequest, looksLikeEssay, REFUSAL, type RoadmapDraft } from "@epicenter/ai";

import { GOAL_MAX, GOAL_MIN } from "@/lib/roadmap-request-constants";
export { GOAL_MAX, GOAL_MIN, REQUEST_IDEAS } from "@/lib/roadmap-request-constants";

export type GoalCheck = { ok: true; goal: string } | { ok: false; error: string; refused?: boolean };
export function checkGoal(raw: string): GoalCheck {
  const goal = raw.replace(/\s+/g, " ").trim();
  if (goal.length < GOAL_MIN) return { ok: false, error: "Say what you'd like the roadmap to help with." };
  if (goal.length > GOAL_MAX) return { ok: false, error: `Keep it under ${GOAL_MAX} characters. Your counsellor can ask for more.` };
  if (isGhostwritingRequest(goal) || looksLikeEssay(goal)) return { ok: false, error: REFUSAL, refused: true };
  return { ok: true, goal };
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** One planning step the counsellor can edit, when the record holds too little to draft from. Rests on the stage fact only. */
export function requestFallbackDraft(base: RoadmapDraft, goal: string): RoadmapDraft {
  const g = base.facts.find((f) => f.id === "G") ? ["G"] : [];
  const due = (n: number) => { const d = addDays(base.window.from, n); return d > base.window.to ? base.window.to : d; };
  return {
    ...base,
    milestones: [{
      id: "request", title: `${base.window.label}: your plan`,
      tasks: [
        { id: "request-1", title: `Meet your counsellor to plan: ${goal}`.slice(0, 160), category: "other", vertical: null, due: due(7), why: "The record holds too little to plan from yet, so the plan starts with a conversation", evidence: g, ai: false },
        { id: "request-2", title: "Write down three things you want this plan to achieve", category: "other", vertical: null, due: due(5), why: "Gives the planning meeting a starting point", evidence: g, ai: false },
      ],
    }],
  };
}
