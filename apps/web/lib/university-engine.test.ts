import { describe, expect, it } from "vitest";
import { INPUT_CATEGORIES, rankFits, scoreUniversityFit, traceFit, type FitUniversity, type InputCategory } from "@epicenter/ai";
import { toFitStudent } from "./recommendations";
import { filterNotesForAudience, type StudentContextBundle } from "./student-context";

// The integration test PO asked for (A8): from the context bundle to the ranking,
// each kind of input is changed on its own and the result must move.
const U = (id: string, o: Partial<FitUniversity>): FitUniversity => ({ id, country: "United Kingdom", setting: "urban", acceptanceRate: null, typicalIbPoints: 38, qsRank: 40, tuition: 40_000, currency: "GBP", studentFacultyRatio: "15:1", courses: ["Economics BSc"], enrolment: 30_000, ...o });
const UNIS = [U("city", {}), U("town", { setting: "rural", enrolment: 9_000, studentFacultyRatio: "8:1" }), U("us", { country: "United States", courses: ["Economics", "Sociology"], studentFacultyRatio: "6:1", typicalIbPoints: null, acceptanceRate: 30 }), U("politics", { courses: ["Politics BA", "Economics BA"] }), U("cs", { courses: ["Computer Science BSc", "Economics BSc"] }), U("psych", { courses: ["Psychology BSc", "Economics BSc"] }), U("bio", { courses: ["Biology BSc", "Economics BSc"] })];
const B = (o: Partial<StudentContextBundle> = {}): StudentContextBundle => ({
  audience: "counsellor", priorities: { top_priority: null, location_pref: null, financial_aid_needed: false, culture_pref: null }, shortlist: [], applications: [],
  profile: { intended_major: "Economics", career_interest: null, subjects: ["Economics HL"], hobbies: [], preferred_countries: ["United Kingdom"], test_scores: { "IB Predicted": 38 }, predicted_grades: { "Economics HL": 6 } },
  activities: [{ kind: "competition", title: "Bangalore Youth Model UN", role: null, organisation: null, description: null, hours_per_week: null, duration_text: null }],
  notes: [{ id: "1", visibility: "shared", type: "meeting", final_text: "Talked about psychology at length." }, { id: "2", visibility: "private", type: "meeting", final_text: "Privately keen on biology." }],
  compass: { version: 1, fields: ["Sociology"], summary: [], themes: ["I", "S"] }, life: { setting: "big_city", breadth: "single", budget: "under_45k" }, achievements: [{ title: "National coding olympiad", level: "national", achieved_on: null, description: null }], ...o,
});
const fits = (b: StudentContextBundle) => Object.fromEntries(UNIS.map((u) => [u.id, scoreUniversityFit(toFitStudent(b), u).fitPct]));
const order = (b: StudentContextBundle) => rankFits(UNIS.map((u) => scoreUniversityFit(toFitStudent(b), u)), "matches").map((r) => r.universityId);
const P = B().profile!;

describe("every input category changes the result", () => {
  const cases: [InputCategory, Partial<StudentContextBundle>, string][] = [
    ["life", { life: { setting: "small_town", size: "small", teaching: "discussion" } }, "town"], ["compass", { compass: null }, "us"], ["profile", { profile: { ...P, intended_major: "Psychology" } }, "psych"],
    ["grades", { profile: { ...P, test_scores: { "IB Predicted": 31 }, predicted_grades: { "Economics HL": 3 } } }, "city"], ["activities", { activities: [] }, "politics"], ["achievements", { achievements: [] }, "cs"],
    ["notes", { notes: [B().notes[1]!] }, "psych"], ["private_notes", { notes: [B().notes[0]!] }, "bio"], ["priorities", { priorities: { top_priority: null, location_pref: null, financial_aid_needed: true, culture_pref: "small" } }, "town"],
  ];
  it.each(cases)("%s", (_c, change, where) => expect(fits(B(change))[where]).not.toBe(fits(B())[where]));
  it("switching the city preference reorders the list", () => {
    const city = order(B()); const town = order(B({ life: { setting: "small_town", size: "small" } }));
    expect(town.indexOf("town")).toBeLessThan(city.indexOf("town")); expect(town.indexOf("city")).toBeGreaterThan(town.indexOf("town"));
  });
  it("the trace names every category, and only what moved the score", () => {
    const seen = new Set(UNIS.flatMap((u) => Object.keys(traceFit(toFitStudent(B({ priorities: { top_priority: null, location_pref: null, financial_aid_needed: true, culture_pref: "small" } })), u))));
    expect([...seen].sort()).toEqual([...INPUT_CATEGORIES].sort());
    expect(traceFit(toFitStudent(B({ life: null, compass: null, achievements: [], notes: [] })), UNIS[0]!)).not.toHaveProperty("compass");
  });
});
describe("a student run", () => {
  it("cannot be moved by a private note, and never mentions one", () => {
    const all = (secret: string | null) => [B().notes[0]!, ...(secret ? [{ id: "9", visibility: "private", type: "meeting", final_text: secret }] : [])];
    const mine = (secret: string | null) => B({ audience: "student", notes: filterNotesForAudience(all(secret), "student") });
    expect(fits(mine("Privately keen on biology"))).toEqual(fits(mine(null)));
    expect(fits(B({ notes: all("Privately keen on biology") }))).not.toEqual(fits(B({ notes: all(null) }))); // the note does matter to a counsellor
    for (const u of UNIS) for (const r of scoreUniversityFit(toFitStudent(mine("Privately keen on biology")), u).reasons) expect(r.text).not.toMatch(/counsellor-only|private/);
  });
  it("gives reasons that name their source", () => {
    const text = scoreUniversityFit(toFitStudent(B({ audience: "student" })), UNIS[3]!).reasons.map((r) => r.text).join(" | ");
    expect(text).toContain("your activities connect with"); expect(text).toContain("the answers asked for a big city"); expect(text).toContain("Predicted 6 in Economics HL");
  });
  it("works with nothing known", () => expect(order(B({ profile: null, priorities: null, notes: [], compass: null, life: null, achievements: [] }))).toHaveLength(UNIS.length));
});
