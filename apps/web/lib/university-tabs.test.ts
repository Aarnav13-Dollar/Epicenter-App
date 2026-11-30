import { describe, expect, it } from "vitest";
import { availableTabs, factSummary, inr, parseTab, pictogram, position, showPastYears } from "./university-tabs";
import type { UniversityView } from "./university-data";

const bare = { satRange: [], actRange: [], ibByCourse: [], requiredDocuments: [], rankingHistory: [], costs: [], scholarships: [], courses: [], flagship: [], popularMajors: [], acceptanceHistory: [], ibText: null, applicationSystem: null, deadlines: null, studentFacultyRatio: null, classSizeNote: null, tuition: null, netPrice: null, enrolment: null, internationalPct: null, setting: null } as unknown as UniversityView;

describe("university tabs", () => {
  it("hides every tab without verified data", () => expect(availableTabs(bare)).toEqual(["overview"]));
  it("shows a tab once it has data", () => expect(availableTabs({ ...bare, classSizeNote: "x" })).toContain("academics"));
  it("does not chart fewer than three points", () => {
    expect(availableTabs({ ...bare, rankingHistory: [{ publisher: "QS", points: [{ year: 2026, rank: 1 }] }] })).not.toContain("admissions");
    expect(showPastYears(bare)).toBe(false);
  });
  it("builds a summary from verified fields only", () => {
    expect(factSummary({ ...bare, name: "X", country: "UK", city: null, founded: null, institutionType: null, acceptanceRate: null, internationalPct: null } as UniversityView)).toBe("X is a university in UK.");
  });
  it("falls back to overview", () => { expect(parseTab("costs")).toBe("costs"); expect(parseTab("<x>")).toBe("overview"); });
  it("fills 20 figures in proportion", () => {
    expect(pictogram(50).reduce((a, b) => a + b, 0)).toBeCloseTo(10);
    expect(pictogram(4.6)[0]).toBeCloseTo(0.92);
  });
  it("clamps positions and converts only known currencies", () => {
    expect(position(1600, 400, 1600)).toBe(100);
    expect(position(0, 400, 1600)).toBe(0);
    expect(inr(1000, "GBP")).toBe("≈ ₹1,22,000");
    expect(inr(1000, "SGD")).toBeNull();
  });
});
