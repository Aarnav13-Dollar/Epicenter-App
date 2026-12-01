import { describe, expect, it } from "vitest";
import { studentWants } from "./student-wants";

const base = { life: null, countries: [], major: null, priorities: null, suggested: [] };
describe("what the student wants", () => {
  it("reads like the brief's example", () => expect(studentWants({ ...base, life: { setting: "big_city", region: "uk", breadth: "single", budget: "under_30k" }, countries: ["United Kingdom", "Singapore"] }).map((w) => w.text)).toEqual(["Big city", "UK", "Single-subject", "Under £30k", "Singapore"]));
  it("nothing said, nothing shown", () => expect(studentWants(base)).toEqual([]));
  it("leaves out paragraphs, and includes aid and their own suggestions", () => expect(studentWants({ ...base, priorities: { top_priority: "Research", location_pref: "x".repeat(60), financial_aid_needed: true, culture_pref: null }, suggested: ["LSE"] }).map((w) => w.text)).toEqual(["Needs financial aid", "Research", "Suggested LSE"]));
});
