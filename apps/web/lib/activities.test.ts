import { describe, expect, it } from "vitest";
import { scoreUniversityFit, traceFit, type FitUniversity } from "@epicenter/ai";
import { profileKindForTask } from "./task-profile-map";
import { activityWhen, legacyShape, parseActivityForm, type ActivityLite } from "./activities";
import { toFitStudent } from "./recommendations";
import type { StudentContextBundle } from "./student-context";

describe("task-profile-map: confirmed task to profile section", () => {
  it.each([
    ["Write a paper on Economics", "academic", "research"],
    ["Finish discussed Research Project", "ec", "research"],
    ["Submit your Extended Essay draft", "academic", "research"],
    ["Compete in the International Economics Olympiad", "other", "competition"],
    ["Lead one new strand of Weekend maths tutoring at a Whitefield government school", "ec", "service"],
    ["Two-week internship at a policy think tank", "other", "work"],
    ["Found a debating society", "ec", "competition"],
    ["Join the school orchestra", "ec", "creative"],
    ["Run the robotics club stall", "ec", "activity"],
  ])("%s -> %s", (title, category, kind) => expect(profileKindForTask({ title, category })).toBe(kind));

  it.each([
    ["Research majors", "other"], ["Research three target universities", "other"], ["Research three summer programmes in economics or public policy", "ec"],
    ["Register for the March 2027 SAT", "testing"], ["Submit UCAS by the 15 October deadline", "documents_admin"], ["Write up your CommonApp Essay", "essay"],
    ["Hold HL Mathematics AA at 7 for the Edinburgh condition", "academic"], ["Upload passport copy", "documents_admin"],
  ])("%s stays off the profile", (title, category) => expect(profileKindForTask({ title, category })).toBeNull());

  it("uses the plan vertical when the title says nothing", () => {
    expect(profileKindForTask({ title: "Weekly visits to the old age home", category: "other", vertical: "community_impact" })).toBe("service");
  });
  it("is deterministic", () => {
    const t = { title: "Write a paper on Economics", category: "academic" };
    expect(new Set(Array.from({ length: 5 }, () => profileKindForTask(t))).size).toBe(1);
  });
});

describe("activity form", () => {
  const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
  it("accepts a full entry", () => {
    const r = parseActivityForm(fd({ kind: "research", title: "Paper on trade", role: "Author", start_date: "2026-08-01", end_date: "2026-11-30", hours_per_week: "3.25", description: "x" }));
    expect("row" in r && r.row).toMatchObject({ kind: "research", title: "Paper on trade", hours_per_week: 3.3, start_date: "2026-08-01" });
  });
  it.each([
    [{ title: "x" }, /name/], [{ title: "Chess", kind: "nope" }, /type/], [{ title: "Chess", start_date: "2026-09-01", end_date: "2026-08-01" }, /before/],
    [{ title: "Chess", hours_per_week: "99" }, /between/], [{ title: "Chess", start_date: "Sept" }, /dates/],
  ])("refuses %o", (o, msg) => { const r = parseActivityForm(fd(o as Record<string, string>)); expect("error" in r && r.error).toMatch(msg); });
  it("drops an evidence id that isn't a uuid", () => {
    const r = parseActivityForm(fd({ title: "Chess", evidence_document_id: "../etc" }));
    expect("row" in r && r.row.evidence_document_id).toBeNull();
  });
  it("describes when and how long", () => {
    expect(activityWhen({ start_date: "2025-03-01", end_date: null, hours_per_week: 3, duration_text: null })).toBe("Mar 2025 – now · 3 hrs/week");
    expect(legacyShape({ kind: "activity", title: "MUN", role: null, organisation: null, description: null, hours_per_week: null, duration_text: "2 years" })).toEqual({ activity: "MUN", role: "", duration: "2 years" });
  });
});

// The brief's test: adding an activity changes the university match score trace.
describe("activities are a real, deterministic input to the university match", () => {
  const U: FitUniversity = { id: "lse", country: "United Kingdom", setting: "urban", acceptanceRate: null, typicalIbPoints: 38, qsRank: 40, tuition: 40_000, currency: "GBP", studentFacultyRatio: "15:1", courses: ["Economics BSc", "Politics BA"], enrolment: 12_000 };
  const B = (activities: ActivityLite[]): StudentContextBundle => ({
    audience: "student", priorities: null, shortlist: [], applications: [], notes: [], compass: null, life: null, achievements: [], activities,
    profile: { intended_major: "Psychology", career_interest: null, subjects: ["Economics HL"], hobbies: [], preferred_countries: ["United Kingdom"], test_scores: { "IB Predicted": 38 }, predicted_grades: {} },
  });
  const paper: ActivityLite = { kind: "research", title: "Research paper", role: null, organisation: null, description: "An independent paper on development economics", hours_per_week: 3, duration_text: null };
  it("with no activities the trace has no activities part; adding one adds it and moves the score", () => {
    const before = traceFit(toFitStudent(B([])), U); const after = traceFit(toFitStudent(B([paper])), U);
    expect(before).not.toHaveProperty("activities");
    expect(after.activities).toBeGreaterThan(0);
    expect(scoreUniversityFit(toFitStudent(B([paper])), U).fitPct).toBeGreaterThan(scoreUniversityFit(toFitStudent(B([])), U).fitPct);
  });
  it("reads the description, not only the name", () => {
    expect(traceFit(toFitStudent(B([{ ...paper, description: null }])), U)).not.toHaveProperty("activities");
  });
  it("gives the same trace every time", () => {
    expect(traceFit(toFitStudent(B([paper])), U)).toEqual(traceFit(toFitStudent(B([paper])), U));
  });
});
