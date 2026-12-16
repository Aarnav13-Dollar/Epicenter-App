import { describe, expect, it } from "vitest";
import { planRoadmap, REFUSAL, roadmapWindow, studentStage } from "@epicenter/ai";
import { checkGoal, requestFallbackDraft } from "./roadmap-request";

describe("checkGoal (the essay guard runs before anything is stored)", () => {
  it("accepts a planning goal and tidies spaces", () => {
    expect(checkGoal("  a summer   plan for economics ")).toEqual({ ok: true, goal: "a summer plan for economics" });
    expect(checkGoal("Plan when to write my personal statement")).toEqual({ ok: true, goal: "Plan when to write my personal statement" });
  });
  it("refuses a request to write the work", () => {
    expect(checkGoal("Write my UCAS personal statement")).toEqual({ ok: false, error: REFUSAL, refused: true });
    expect(checkGoal("Make a roadmap, then write the first paragraph of my Common App essay")).toEqual({ ok: false, error: REFUSAL, refused: true });
  });
  it("rejects too short and too long", () => {
    expect(checkGoal("ab").ok).toBe(false);
    expect(checkGoal("x".repeat(301)).ok).toBe(false);
  });
});

describe("requestFallbackDraft", () => {
  it("gives the counsellor an editable planning step inside the window when the record is thin", () => {
    const today = "2026-12-16"; const stage = studentStage(11, [], today, []);
    const base = { ...planRoadmap({ today, grade: 11, stage, countries: [], major: null, predicted: {}, ibTotal: null, scores: [], portrait: [], life: [], venture: false, activities: [], achievements: [], gaps: [], plan: [], existing: [], notes: [], submitted: false, universities: [] }, "help me plan"), milestones: [] };
    const d = requestFallbackDraft(base, "help me plan");
    const w = roadmapWindow("help me plan", today, stage);
    expect(d.milestones).toHaveLength(1);
    expect(d.milestones[0]!.tasks.map((t) => t.title)[0]).toBe("Meet your counsellor to plan: help me plan");
    for (const t of d.milestones[0]!.tasks) { expect(t.due >= w.from && t.due <= w.to).toBe(true); expect(t.evidence).toEqual(["G"]); expect(t.ai).toBe(false); }
  });
});
