import { describe, expect, it } from "vitest";
import { profileGaps, type GapInput } from "./profile-gaps";

const EMPTY: GapInput = { grade: null, major: null, career: null, countries: [], subjects: [], predicted: {}, scores: {}, activities: 0, hobbies: 0, achievements: 0, testsDone: [], compassReleased: false, priorities: false };
const FULL: GapInput = { grade: 11, major: "Economics", career: "Policy", countries: ["UK"], subjects: ["a"], predicted: { a: 6 }, scores: { SAT: 1 }, activities: 1, hobbies: 1, achievements: 1, testsDone: ["interests", "personality", "reasoning", "story", "university_life"], compassReleased: true, priorities: true };
describe("profile gaps", () => {
  it("nothing recorded is 0%, everything is 100%", () => { expect(profileGaps(EMPTY, "/s").percent).toBe(0); expect(profileGaps(FULL, "/s")).toEqual({ gaps: [], percent: 100 }); });
  it.each([["scores", { scores: {} }], ["achievements", { achievements: 0 }], ["compass", { compassReleased: false }], ["life", { testsDone: ["interests", "personality", "reasoning", "story"] }], ["major", { major: null }]])("finds missing %s", (id, o) => expect(profileGaps({ ...FULL, ...o }, "/s").gaps.map((g) => g.id)).toEqual([id]));
  it("every gap links somewhere under the student and says why", () => { for (const g of profileGaps(EMPTY, "/counsellor/students/x").gaps) { expect(g.href).toMatch(/^\/counsellor\/students\/x/); expect(g.why.length).toBeGreaterThan(5); } });
});
