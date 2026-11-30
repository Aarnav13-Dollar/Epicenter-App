import { describe, expect, it } from "vitest";
import {
  courseMatch, rankFits, scoreUniversityFit, FIT_CONFIG,
  type FitStudent, type FitUniversity,
} from "../../../packages/ai/src/score-university-fit";

const uni = (o: Partial<FitUniversity> = {}): FitUniversity => ({
  id: "u", country: "United Kingdom", setting: null, acceptanceRate: null, typicalIbPoints: null,
  qsRank: 40, tuition: null, currency: null, studentFacultyRatio: null, courses: ["Economics BSc"], ...o,
});
const student = (ib: number | null, o: Partial<FitStudent["preferences"]> = {}): FitStudent => ({
  ibPredicted: ib,
  preferences: { majors: ["Economics"], countries: ["United Kingdom"], setting: null, budgetSensitive: false, smallClasses: false, noteInterests: [], ...o },
});

describe("scoreUniversityFit", () => {
  it("weights total 100 and scores stay in range", () => {
    expect(Object.values(FIT_CONFIG.weights).reduce((a, b) => a + b, 0)).toBe(100);
    for (const ib of [null, 24, 38, 45]) {
      const { fitPct } = scoreUniversityFit(student(ib), uni());
      expect(fitPct).toBeGreaterThanOrEqual(0);
      expect(fitPct).toBeLessThanOrEqual(100);
    }
  });
  it.each([[37, "reach"], [38, "target"], [42, "target"], [43, "safety"]])("IB %i against 38 is %s", (ib, band) => {
    expect(scoreUniversityFit(student(ib), uni({ typicalIbPoints: 38 })).band).toBe(band);
  });
  it("a very selective university is a reach even at 45", () => {
    expect(scoreUniversityFit(student(45), uni({ acceptanceRate: 4.6, typicalIbPoints: 38 })).band).toBe("reach");
    expect(scoreUniversityFit(student(45), uni({ qsRank: 2 })).band).toBe("reach");
  });
  it("never claims a safety when selectivity is unverified", () => {
    expect(scoreUniversityFit(student(45), uni({ qsRank: null })).band).not.toBe("safety");
    expect(scoreUniversityFit(student(45), uni({ qsRank: 40 })).band).toBe("target");
    expect(scoreUniversityFit(student(45), uni({ country: "United States", qsRank: 43 })).band).toBe("reach");
  });
  it("without a prediction nothing is a safety", () => {
    for (const u of [uni(), uni({ typicalIbPoints: 30 }), uni({ typicalIbPoints: 39 }), uni({ qsRank: null })])
      expect(scoreUniversityFit(student(null), u).band).not.toBe("safety");
  });
  it("course, country and budget each move the score the right way", () => {
    const base = scoreUniversityFit(student(38), uni()).fitPct;
    expect(scoreUniversityFit(student(38), uni({ courses: ["History"] })).fitPct).toBeLessThan(base);
    expect(scoreUniversityFit(student(38), uni({ country: "Canada" })).fitPct).toBeLessThan(base);
    const b = student(38, { budgetSensitive: true });
    expect(scoreUniversityFit(b, uni({ tuition: 10000, currency: "GBP" })).fitPct)
      .toBeGreaterThan(scoreUniversityFit(b, uni({ tuition: 60000, currency: "GBP" })).fitPct);
  });
  it("unverified courses are neutral, not a match", () => {
    expect(courseMatch(["Economics"], [])).toBeNull();
    expect(scoreUniversityFit(student(38), uni({ courses: [] })).offersMajor).toBe(false);
  });
  it("matches related families", () => {
    expect(courseMatch(["Biochemistry"], ["Biological Sciences BSc"])).toBe(0.7);
    expect(courseMatch(["Computer Science"], ["Computing BEng"])).toBe(0.7);
    expect(courseMatch(["Economics"], ["Law LLB"])).toBe(0);
  });
  it("is deterministic", () => {
    expect(scoreUniversityFit(student(38), uni())).toEqual(scoreUniversityFit(student(38), uni()));
  });
});

describe("course-specific IB requirements", () => {
  const u = uni({ qsRank: 68, typicalIbPoints: 38, ibByCourse: [{ course: "Economics", points: 38 }, { course: "Computer Science", points: 39 }] });
  it("uses the requirement for the student's own course", () => {
    const cs = scoreUniversityFit(student(43, { majors: ["Computer Science"] }), u);
    expect(cs.band).toBe("target");
    expect(cs.reasons[0].text).toContain("39 for Computer Science");
  });
  it("never borrows another course's requirement", () => {
    const bio = scoreUniversityFit(student(45, { majors: ["Biochemistry"] }), u);
    expect(bio.band).not.toBe("safety");
    expect(bio.reasons[0].code).not.toBe("ib_vs_requirement");
  });
});

describe("rankFits", () => {
  const all = [
    scoreUniversityFit(student(43), uni({ id: "reach", acceptanceRate: 5 })),
    scoreUniversityFit(student(43), uni({ id: "target", typicalIbPoints: 40 })),
    scoreUniversityFit(student(43), uni({ id: "safety", typicalIbPoints: 36 })),
    scoreUniversityFit(student(43), uni({ id: "nocourse", typicalIbPoints: 36, courses: ["Law LLB"] })),
  ];
  it("matches sorts by fit", () => {
    const f = rankFits(all, "matches").map((r) => r.fitPct);
    expect(f).toEqual([...f].sort((a, b) => b - a));
  });
  it("competitive is safety then target, no reach", () => {
    const b = rankFits(all, "competitive").map((r) => r.band);
    expect(b).not.toContain("reach");
    expect(b.indexOf("target")).toBeGreaterThan(b.lastIndexOf("safety"));
  });
  it("major keeps only universities offering it", () => {
    expect(rankFits(all, "major").map((r) => r.universityId)).not.toContain("nocourse");
  });
});
