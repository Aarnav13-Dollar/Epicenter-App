import { describe, expect, it } from "vitest";
import { basedOn, basisText, fieldMentions, scoreOpportunity, analyseGaps, type PlanProfile } from "@epicenter/ai";
import { filterOpportunities, NO_FILTER, type Opportunity } from "./opportunity-view";

const T = "2026-12-01";
const O = (o: Partial<Opportunity>): Opportunity => ({ id: "1", title: "T", organiser: "o", type: "competition", subjects: ["economics"], vertical: "super_curricular", grades: [11], india_eligible: true, eligibility_notes: null, cost_type: "free", cost_note: null, pay_to_play: false, effort_hours: 10, format: "online", location: null, deadline: null, last_deadline: null, event_date: null, recurring: true, self_paced: false, registration_url: "https://a.b", source_url: "https://a.b", evidence: [], grounding_urls: [], ib_links: [], value_note: null, status: "approved", scope: "global", school_id: null, discovered: false, verified_at: null, ...o });
const find = (items: Opportunity[], f: object) => filterOpportunities(items, { ...NO_FILTER, ...f }, T).map((o) => o.id);
describe("search", () => {
  const xs = [O({ id: "a", title: "Essay prize", deadline: "2026-12-20" }), O({ id: "b", type: "paper", title: "Write a paper on Economics", india_eligible: null, self_paced: true, registration_url: null, source_url: null }), O({ id: "c", format: "in_person", cost_type: "paid", india_eligible: null, vertical: "community_impact", subjects: ["psychology"], last_deadline: "2026-03-01" })];
  it.each([["keyword", { q: "PAPER econ" }, ["b"]], ["subject", { subject: "psychology" }, ["c"]], ["type", { type: "paper" }, ["b"]], ["area", { vertical: "community_impact" }, ["c"]], ["a month", { within: "30" }, ["a"]], ["next cycle within a year", { within: "365" }, ["a", "c"]], ["any time", { within: "any" }, ["b"]], ["cost", { cost: "paid" }, ["c"]], ["India, where unknown is not yes", { india: true }, ["a", "b"]], ["format", { format: "in_person" }, ["c"]]])("%s", (_n, f, want) => expect(find(xs, f)).toEqual(want));
});
describe("personal reasons", () => {
  const P = (o: Partial<PlanProfile> = {}): PlanProfile => ({ grade: 11, major: "Economics", subjects: [], countries: [], budgetSensitive: false, ibPredicted: null, activities: [], targetIb: null, selectiveTargets: [], bridgeFields: [], hasCompass: false, completed: [], applications: [], ...o });
  const score = (p: PlanProfile, o = O({ type: "research" })) => scoreOpportunity(o, p, analyseGaps(P()), T);
  it.each([["Compass", { themes: ["I" as const] }, /Compass shows you enjoy investigating/], ["grades", { predicted: { "Economics HL": 6 } }, /predicted 6 in Economics HL/], ["notes", { noteFields: ["Economics"] }, /meeting notes mention economics/], ["activities", { activities: [{ activity: "School economics society" }] }, /Builds on School economics society/], ["achievements", { achievements: [{ title: "National Economics Olympiad, finalist", level: "national" }] }, /Follows on from National Economics/]])("%s raise the score and say why", (_n, extra, why) => {
    const r = score(P(extra)); expect(r.score).toBeGreaterThan(score(P()).score); expect(r.reasons.join(" ")).toMatch(why);
  });
  it("an entrepreneurial student is offered independent projects, with the reason", () => expect(score(P({ life: { venture: "want" } }), O({ type: "independent_project" })).reasons.join(" ")).toContain("You told us you want to start something of your own"));
  it("nothing known, nothing claimed", () => expect(score(P()).reasons.join(" ")).not.toMatch(/Compass|notes|told us|predicted/));
});
describe("based on", () => {
  const b = { student: true, themes: ["R" as const], hasCompass: true, life: { setting: "big_city" as const }, major: "Economics", predicted: { "Economics HL": 6 }, ibTotal: null, activities: ["Model UN"], achievements: [], notes: 3, privateNotes: 2, noteFields: ["Economics"] };
  it("names each source with its reason", () => expect(basisText(basedOn(b))).toBe("Based on: your Compass (you're energised by making things), your University & life answers (you want to live in a big city), your profile (you want to study Economics), IB Economics HL predicted 6, 1 activity (including Model UN), 3 meeting notes (mentioning Economics)"));
  it("a student is never told that private notes exist", () => expect(basisText(basedOn(b))).not.toMatch(/private|counsellor-only/));
  it("a counsellor reads they, and the private notes are declared", () => { const t = basisText(basedOn({ ...b, student: false })); expect(t).toContain("2 counsellor-only notes"); expect(t).not.toMatch(/\byou/); });
  it("empty in, empty out", () => expect(basisText(basedOn({ ...b, themes: [], hasCompass: false, life: null, major: null, predicted: {}, activities: [], notes: 0, privateNotes: 0, noteFields: [] }))).toBe(""));
});
describe("achievements in the gap analysis", () => {
  const P: PlanProfile = { grade: 11, major: "Economics", subjects: [], countries: ["United Kingdom"], budgetSensitive: false, ibPredicted: null, activities: [], targetIb: null, selectiveTargets: [], bridgeFields: [], hasCompass: false, completed: [], applications: [] };
  const level = (achievements: PlanProfile["achievements"]) => analyseGaps({ ...P, achievements }).find((g) => g.vertical === "super_curricular")!;
  it("count, and national counts more than school", () => { expect(level([]).level).toBe(0); expect(level([{ title: "Essay prize", level: "school" }]).level).toBe(1); const n = level([{ title: "Essay prize", level: "national" }]); expect(n.level).toBe(2); expect(n.reason).toContain("Essay prize"); });
});
describe("field mentions in notes", () => {
  it("finds subjects, most mentioned first", () => expect(fieldMentions(["Loves economics and reads psychology", "Economics again"]).map((f) => f.id)).toEqual(["economics", "psychology"]));
  it.each(["Does not want medicine", "She is less interested in psychology now", "Personal statement done, plan for the city trip", "Education was discussed with the family", "Agreed the rules"])("%s → nothing", (t) => expect(fieldMentions([t])).toEqual([]));
});
