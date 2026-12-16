import { describe, expect, it } from "vitest";
import { describePreview, journeyByGrade, nextYear, totalMoving, validateYearInput, type JourneyYear, type RolloverPreview } from "@/lib/academic-year";

describe("nextYear", () => {
  it("suggests the following school year", () => {
    expect(nextYear({ label: "2026-27", start_date: "2026-08-01", end_date: "2027-06-30" })).toEqual({ label: "2027-28", start: "2027-08-01", end: "2028-06-30" });
    expect(nextYear({ label: "2099-00", start_date: "2099-08-01", end_date: "2100-06-30" }).label).toBe("2100-01");
  });
});

describe("validateYearInput", () => {
  it("accepts a well-formed year", () => expect(validateYearInput("2027-28", "2027-08-01", "2028-06-30")).toBeNull());
  it("rejects a bad label", () => expect(validateYearInput("2027/28", "2027-08-01", "2028-06-30")).toMatch(/2027-28/));
  it("rejects years that don't follow", () => expect(validateYearInput("2027-29", "2027-08-01", "2028-06-30")).toMatch(/follow/));
  it("rejects an end before the start", () => expect(validateYearInput("2027-28", "2028-08-01", "2028-06-30")).toMatch(/end after/));
});

describe("rollover preview", () => {
  const p: RolloverPreview = { dry_run: true, from: "2026-27", to: "2027-28", promote: [{ grade: 11, count: 10 }, { grade: 10, count: 1 }], leavers: [{ id: "a", name: "A" }, { id: "b", name: "B" }], skipped: 1, graduation_year: 2027 };
  it("describes every move", () => {
    expect(describePreview(p)).toEqual([
      "10 students move from Grade 11 to Grade 12",
      "1 student moves from Grade 10 to Grade 11",
      "2 Grade 12 students graduate and are added to the Graduates Archive (class of 2027)",
      "1 student has no grade for 2026-27 and won't move",
    ]);
  });
  it("counts everyone who moves", () => expect(totalMoving(p)).toBe(13));
  it("says so when nobody is enrolled", () => expect(describePreview({ ...p, promote: [], leavers: [], skipped: 0 })).toEqual(["No students are enrolled this year."]));
});

describe("journeyByGrade", () => {
  const y = (grade: number, label: string): JourneyYear => ({ year_id: label, label, grade, section: null, status: "active", is_current: false, counsellor: null, start_date: "", end_date: "", milestones: [], completed: [], activities: [], achievements: [], grades: [] });
  it("always shows Grade 9 to 12, in order, with gaps", () => {
    const g = journeyByGrade([y(12, "2027-28"), y(11, "2026-27")]);
    expect(g.map((x) => x.grade)).toEqual([9, 10, 11, 12]);
    expect(g[0]!.years).toEqual([]);
    expect(g[3]!.years.map((x) => x.label)).toEqual(["2027-28"]);
  });
  it("keeps a repeated grade as two years", () => {
    expect(journeyByGrade([y(11, "2025-26"), y(11, "2026-27")])[2]!.years).toHaveLength(2);
  });
});
