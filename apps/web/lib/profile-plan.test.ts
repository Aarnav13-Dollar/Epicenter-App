import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { activityPoints, analyseGaps, buildPlan, classifyActivity, eligible, expectedLevels, scoreOpportunity, studentStage, type PlanProfile } from "../../../packages/ai/src/profile-plan";
import { isGroundedText, plainReport } from "../../../packages/ai/src/explain-plan";
import type { Opportunity } from "../../../packages/ai/src/opportunity-types";

const T = "2026-11-30";
const P = (o: Partial<PlanProfile> = {}): PlanProfile => ({ grade: 11, major: "Economics", subjects: ["Economics HL", "Mathematics: Analysis and Approaches HL"], countries: ["United Kingdom"], budgetSensitive: false, ibPredicted: null, activities: [], targetIb: null, selectiveTargets: [], bridgeFields: [], hasCompass: false, completed: [], applications: [], ...o });
const O = (o: Partial<Opportunity> = {}): Opportunity => ({ id: "1", title: "T", organiser: "o", type: "competition", subjects: ["economics"], vertical: "super_curricular", grades: [11, 12], india_eligible: true, eligibility_notes: null, cost_type: "free", cost_note: null, pay_to_play: false, effort_hours: 20, format: "online", location: null, deadline: "2027-02-01", last_deadline: null, event_date: null, recurring: true, self_paced: false, registration_url: "https://a.b", source_url: "https://a.b", evidence: [], grounding_urls: [], ib_links: [], value_note: null, status: "approved", scope: "global", school_id: null, discovered: false, verified_at: "2026-11-30", ...o });
const none = { pinned: [], removed: [], added: [] };
const seed: Opportunity[] = JSON.parse(readFileSync(new URL("../../../packages/db/seed/opportunities/verified.json", import.meta.url), "utf8")).map((r: Record<string, never>, i: number) => O({ id: String(i), title: r.title, type: r.type, subjects: [r.subject, ...(r.subjects as string[])], vertical: r.vertical, grades: r.grades, india_eligible: r.india === "y" ? true : null, cost_type: r.cost, pay_to_play: r.p2p, effort_hours: r.hours, deadline: /^\d/.test(r.dl) ? r.dl : null, last_deadline: String(r.dl).startsWith("E:") ? String(r.dl).slice(2) : null, event_date: r.event, self_paced: r.dl === "R", ib_links: r.ib }));

describe("gap analysis", () => {
  it.each([["Weekend maths tutoring at a government school (CAS)", "community_impact"], ["Varsity basketball", "extracurricular"], ["Bangalore Youth Model UN", "co_curricular"], ["NCBS summer research attachment", "super_curricular"], ["Open-source contributor", "super_curricular"], ["Carnatic violin", "extracurricular"]])("%s", (activity, v) => expect(classifyActivity({ activity })).toBe(v));
  it("rewards leading and staying", () => { expect(activityPoints({ activity: "x" })).toBe(1); expect(activityPoints({ activity: "x", role: "Captain", duration: "3 yrs" })).toBe(3); });
  it("UK targets expect strong super-curriculars, US targets expect breadth", () => {
    expect(expectedLevels({ countries: ["United Kingdom"], selectiveTargets: [] })).toMatchObject({ super_curricular: 3, community_impact: 1 });
    expect(expectedLevels({ countries: ["United States"], selectiveTargets: [] })).toMatchObject({ super_curricular: 2, community_impact: 2, extracurricular: 2 });
  });
  it("an empty profile is a gap, with a reason", () => { const g = analyseGaps(P()).find((x) => x.vertical === "super_curricular")!; expect(g.status).toBe("gap"); expect(g.reason).toMatch(/Nothing on record/); });
  it("academics compares with a verified requirement", () => {
    const at = (ib: number | null) => analyseGaps(P({ ibPredicted: ib, targetIb: { points: 38, university: "LSE" } }))[0]!;
    expect(at(39).status).toBe("strong"); expect(at(null).reason).toMatch(/provisional/); expect(at(null).status).toBe("developing"); expect(at(37).reason).toBe("Predicted 37 against 38 asked by LSE.");
  });
  it("finished plan items count", () => expect(analyseGaps(P({ completed: [{ title: "Prize", vertical: "super_curricular" }] })).find((x) => x.vertical === "super_curricular")!.level).toBe(2)); // a confirmed result is worth two points
});
describe("timeline", () => {
  it("reads as the brief asks", () => expect(studentStage(11, ["United Kingdom"], T).label).toBe("Grade 11 · November · 11 months to UCAS"));
  it("grade 12 in November works towards 13 January 2027", () => expect(studentStage(12, ["United Kingdom"], T)).toMatchObject({ applyBy: "2027-01-13", label: "Grade 12 · November · 6 weeks to UCAS January date" }));
  it("grade 9 works towards its own cycle", () => expect(studentStage(9, [], T).applyBy).toBe("2029-10-15"));
  it("a US-only applicant works to 1 November", () => expect(studentStage(11, ["United States"], T).applyBy).toBe("2027-11-01"));
  it("the academic year turns over mid-year", () => expect(studentStage(11, ["United Kingdom"], "2027-05-01").applyBy).toBe("2027-10-15"));
  it("after the deadlines it says so", () => expect(studentStage(12, ["United Kingdom"], "2027-02-20").note).not.toBeNull());
});
describe("eligibility", () => {
  const s = studentStage(11, [], T);
  it.each([
    ["pending", { status: "pending" as const }], ["rejected", { status: "rejected" as const }], ["expired", { status: "expired" as const }], ["wrong grade", { grades: [12] }], ["closed to India", { india_eligible: false }],
    ["past", { deadline: "2026-11-29" }], ["no time to prepare", { deadline: "2026-12-02", effort_hours: 60 }], ["past event", { event_date: "2026-11-01" }],
  ])("%s is out", (_n, o) => expect(eligible(O(o), P(), T, s)).toBe(false));
  it("a budget-sensitive student is never shown paid entries", () => { expect(eligible(O({ cost_type: "paid" }), P({ budgetSensitive: true }), T, s)).toBe(false); expect(eligible(O({ cost_type: "paid" }), P(), T, s)).toBe(true); });
});
describe("matching", () => {
  const g = analyseGaps(P());
  const score = (o: Partial<Opportunity>, p = P()) => scoreOpportunity(O(o), p, g, T).score;
  it("subject match beats a related subject, which beats none", () => { expect(score({})).toBeGreaterThan(score({ subjects: ["business", "economics"] })); expect(score({ subjects: ["biology_medicine"] })).toBeLessThan(score({ subjects: ["business", "economics"] })); });
  it("pay-to-play loses to free", () => expect(score({ pay_to_play: true, cost_type: "paid" })).toBeLessThan(score({})));
  it("filling a gap is worth more than adding to a strength", () => {
    const strong = analyseGaps(P({ activities: [{ activity: "Research internship", role: "Lead", duration: "3 yrs" }, { activity: "Research paper", role: "Lead", duration: "2 yrs" }] }));
    expect(scoreOpportunity(O(), P(), strong, T).score).toBeLessThan(score({}));
  });
  it("a Compass bridge field counts, and says so", () => { const r = scoreOpportunity(O({ subjects: ["computer_science"] }), P({ major: "Sociology", bridgeFields: ["Computer science"] }), g, T); expect(r.reasons[0]).toMatch(/bridge field/); });
  it("volunteering never claims to be about a subject", () => expect(scoreOpportunity(O({ vertical: "community_impact", type: "community_project" }), P(), g, T).reasons.join(" ")).not.toMatch(/subject/));
  it("every reason traces to the profile or the entry", () => expect(scoreOpportunity(O(), P(), g, T).reasons.join(" ")).toMatch(/subject area: Economics.*Closes 1 February.*20 hours/));
});
describe("the plan on the real seed", () => {
  const plan = buildPlan(P(), seed, none, T);
  it("is dated, varied and not all courses", () => {
    expect(plan.items.length).toBeGreaterThanOrEqual(8);
    expect(plan.items.filter((i) => i.type === "course").length).toBeLessThanOrEqual(3);
    expect(new Set(plan.items.map((i) => i.vertical)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(plan.items.map((i) => i.horizon)).size).toBe(3);
    for (const i of plan.items) expect(i.reasons.length).toBeGreaterThan(0);
  });
  it("only official dates are called deadlines", () => { for (const i of plan.items.filter((x) => x.dateKind === "deadline")) expect(seed.find((o) => `opp:${o.id}` === i.key)!.deadline).toBe(i.date); });
  it("nothing is due in the past and no pay-to-play is suggested", () => { for (const i of plan.items) { if (i.date) expect(i.date >= T).toBe(true); expect(seed.find((o) => `opp:${o.id}` === i.key)?.pay_to_play ?? false).toBe(false); } });
  it("is the same every time", () => expect(buildPlan(P(), seed, none, T)).toEqual(plan));
  it("includes IB-linked actions for grade 11", () => expect(plan.items.map((i) => i.key)).toEqual(expect.arrayContaining(["act:ia-essay", "act:cas-project"])));
  it("a counsellor can remove, pin and add", () => {
    const first = plan.items.find((i) => i.kind === "opportunity")!; const outsider = seed.find((o) => !plan.items.some((i) => i.key === `opp:${o.id}`) && !o.deadline)!;
    const p = buildPlan(P(), seed, { removed: [first.key], pinned: [], added: [`opp:${outsider.id}`] }, T);
    expect(p.items.some((i) => i.key === first.key)).toBe(false); expect(p.items.find((i) => i.key === `opp:${outsider.id}`)?.addedBy).toBe("counsellor");
  });
  it("a counsellor cannot add something that isn't approved", () => expect(buildPlan(P(), [O({ id: "z", status: "pending" })], { ...none, added: ["opp:z"] }, T).items.some((i) => i.key === "opp:z")).toBe(false));
  it("grade 12 in November is kept short and before the application date", () => { const p = buildPlan(P({ grade: 12 }), seed, none, T); expect(p.items.length).toBeLessThanOrEqual(8); for (const i of p.items.filter((x) => x.date && x.dateKind !== "expected")) expect(i.date! <= "2027-01-13").toBe(true); });
});
describe("phase of application", () => {
  const app = (status: string, uk = true) => ({ status, uk, university: "X" });
  it("once everything is submitted, nothing new is suggested and nobody is told to write a statement", () => {
    const p = buildPlan(P({ grade: 12, applications: [app("submitted"), app("interview_requested"), app("offer_received", false)] }), seed, none, T);
    expect(p.items.every((i) => i.kind === "action")).toBe(true); expect(p.items.map((i) => i.key)).toEqual(expect.arrayContaining(["act:interview", "act:offer-conditions", "act:mocks"]));
    expect(JSON.stringify(p.items)).not.toMatch(/personal statement/i); expect(p.stage.label).toMatch(/applications submitted/);
  });
  it("UCAS sent with US to go plans towards regular decision", () => expect(buildPlan(P({ grade: 12, applications: [app("submitted"), app("preparing", false)] }), seed, none, T).stage.label).toBe("Grade 12 · November · about 5 weeks to regular decision deadlines"));
  it("a research attachment is worth more than taking part", () => { const g = analyseGaps(P({ activities: [{ activity: "NCBS summer research attachment", role: "Student intern", duration: "6 weeks" }] })); expect(g.find((x) => x.vertical === "super_curricular")!.status).toBe("developing"); });
  it("grade 12 is only offered short things", () => { for (const i of buildPlan(P({ grade: 12, applications: [app("preparing")] }), seed, none, T).items) expect(i.hours).toBeLessThanOrEqual(12); });
});
describe("grounding", () => {
  it.each([["Closes 14 January and suits you.", true], ["Closes 15 January.", false], ["This raises your chances.", false], ["It will impress admissions.", false]])("%s", (t, ok) => expect(isGroundedText(t, "Closes 14 January")).toBe(ok));
  it("the plain report states only facts", () => expect(plainReport({ month: "November", done: ["A"], inProgress: [], next: [{ title: "B", date: null }] })).toBe("In November, 1 item on the plan was completed: A. Coming up next: B."));
});
