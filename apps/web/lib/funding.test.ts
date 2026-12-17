import { describe, expect, it } from "vitest";
import {
  checkScholarship, examApplies, examOnRecord, INCOME_BANDS, rankFits, recommend, scoreUniversityFit,
  type EligibilityFacts, type FitStudent, type FitUniversity, type Scholarship,
} from "@epicenter/ai";
import { parseFundingProfile } from "./funding-profile";
import { testScore, toFitStudent } from "./recommendations";
import type { StudentContextBundle } from "./student-context";

// Stage 17 Agent B. All universities and schemes here are fictional fixtures;
// none of these facts describe a real institution.

const facts = (o: Partial<EligibilityFacts> = {}): EligibilityFacts => ({
  ibPredicted: 37, sat: null, citizenships: ["India"], residency: "India", familyIncomeBand: "10k_30k", gender: null, majors: ["Chemistry"], ...o,
});
const scheme = (o: Partial<Scholarship> = {}): Scholarship => ({
  id: "s1", universityId: "u1", provider: "Northfield College", name: "Northfield Access Award", kind: "need",
  sourceUrl: "https://example.edu/award", checkedOn: "2026-12-01", ...o,
});

describe("checkScholarship: every criterion passes or no route", () => {
  it("a scheme with no restrictions is open", () => {
    const c = checkScholarship(facts(), scheme({ kind: "merit" }));
    expect(c.ok).toBe(true);
    expect(c.because.join()).toMatch(/no citizenship, income or grade restriction/);
  });
  it.each([
    [{ minIb: 36 }, facts({ ibPredicted: 36 }), true],
    [{ minIb: 40 }, facts({ ibPredicted: 36 }), false],
    [{ minSat: 1400 }, facts({ sat: 1450 }), true],
    [{ minSat: 1400 }, facts({ sat: 1310 }), false],
    // IB and SAT minimums are alternatives for different curricula.
    [{ minIb: 42, minSat: 1400 }, facts({ ibPredicted: 35, sat: 1420 }), true],
    [{ minIb: 42, minSat: 1500 }, facts({ ibPredicted: 35, sat: 1420 }), false],
  ])("grades %j", (o, f, ok) => expect(checkScholarship(f, scheme(o)).ok).toBe(ok));
  it("a minimum with no score on record is never assumed met, and is not asked about", () => {
    const c = checkScholarship(facts({ ibPredicted: null }), scheme({ minIb: 34 }));
    expect(c.ok).toBe(false); expect(c.ask).toEqual([]); expect(c.unconfirmed.length).toBe(1);
  });

  it("citizenship on the allowed list passes, with the reason", () => {
    const c = checkScholarship(facts(), scheme({ citizenshipsAllowed: ["India", "Sri Lanka"] }));
    expect(c.ok).toBe(true); expect(c.because).toContain("Open to India citizens");
  });
  it("citizenship off the allowed list fails", () => expect(checkScholarship(facts({ citizenships: ["Kenya"] }), scheme({ citizenshipsAllowed: ["India"] })).ok).toBe(false));
  it("an OCI holder passes only where OCI is named", () => {
    expect(checkScholarship(facts({ citizenships: ["Canada", "OCI"] }), scheme({ citizenshipsAllowed: ["India", "OCI"] })).ok).toBe(true);
    expect(checkScholarship(facts({ citizenships: ["Canada", "OCI"] }), scheme({ citizenshipsAllowed: ["India"] })).ok).toBe(false);
  });
  it("a dual citizen is excluded when either passport is", () => {
    const c = checkScholarship(facts({ citizenships: ["India", "United States"] }), scheme({ citizenshipsExcluded: ["United States"] }));
    expect(c.ok).toBe(false); expect(c.failed[0]).toMatch(/United States/);
  });
  it("unknown citizenship asks, never guesses", () => {
    for (const cits of [[], null, undefined]) {
      const c = checkScholarship(facts({ citizenships: cits }), scheme({ citizenshipsAllowed: ["India"] }));
      expect(c.ok).toBe(false); expect(c.ask).toEqual(["citizenship"]);
    }
  });

  it.each([["India", true], ["Singapore", false]])("residency %s", (r, ok) => expect(checkScholarship(facts({ residency: r }), scheme({ residencyRequired: ["India"] })).ok).toBe(ok));
  it("unknown residency asks", () => expect(checkScholarship(facts({ residency: null }), scheme({ residencyRequired: ["India"] })).ask).toEqual(["residency"]));

  it("income: the whole band must be under the cap", () => {
    expect(checkScholarship(facts({ familyIncomeBand: "10k_30k" }), scheme({ incomeCap: 40_000, incomeCapCurrency: "USD" })).ok).toBe(true);
    expect(checkScholarship(facts({ familyIncomeBand: "60k_100k" }), scheme({ incomeCap: 40_000, incomeCapCurrency: "USD" })).ok).toBe(false);
    const straddle = checkScholarship(facts({ familyIncomeBand: "30k_60k" }), scheme({ incomeCap: 40_000, incomeCapCurrency: "USD" }));
    expect(straddle.ok).toBe(false); expect(straddle.ask).toEqual([]);
  });
  it("an income cap in rupees is compared, not ignored", () => {
    // ₹8,00,000 is about $9,600: only the lowest band sits wholly under it.
    expect(checkScholarship(facts({ familyIncomeBand: "under_10k" }), scheme({ incomeCap: 800_000, incomeCapCurrency: "INR" })).ok).toBe(false);
    expect(checkScholarship(facts({ familyIncomeBand: "under_10k" }), scheme({ incomeCap: 1_000_000, incomeCapCurrency: "INR" })).ok).toBe(true);
  });
  it("unknown income asks; 'rather not say' is respected and not asked again", () => {
    expect(checkScholarship(facts({ familyIncomeBand: null }), scheme({ incomeCap: 50_000, incomeCapCurrency: "USD" })).ask).toEqual(["family_income"]);
    const c = checkScholarship(facts({ familyIncomeBand: "prefer_not_to_say" }), scheme({ incomeCap: 50_000, incomeCapCurrency: "USD" }));
    expect(c.ok).toBe(false); expect(c.ask).toEqual([]);
  });
  it("an unknown currency never passes", () => expect(checkScholarship(facts(), scheme({ incomeCap: 50_000, incomeCapCurrency: "XYZ" })).ok).toBe(false));

  it.each([[["Chemistry", "Physics"], true], [["Fine Art"], false]])("subject %j", (subjects, ok) => expect(checkScholarship(facts(), scheme({ subjects })).ok).toBe(ok));
  it("gender: unknown is never assumed, and never asked", () => {
    const c = checkScholarship(facts({ gender: null }), scheme({ gender: "female" }));
    expect(c.ok).toBe(false); expect(c.ask).toEqual([]);
    expect(checkScholarship(facts({ gender: "Female" }), scheme({ gender: "female" })).ok).toBe(true);
    expect(checkScholarship(facts({ gender: "male" }), scheme({ gender: "female" })).ok).toBe(false);
  });
  it("region matches through the country of residence", () => {
    expect(checkScholarship(facts({ residency: "Nepal" }), scheme({ regions: ["South Asia"] })).ok).toBe(true);
    expect(checkScholarship(facts({ residency: "Canada" }), scheme({ regions: ["South Asia"] })).ok).toBe(false);
    expect(checkScholarship(facts({ residency: null }), scheme({ regions: ["South Asia"] })).ask).toEqual(["residency"]);
    // A region we cannot place (an Indian state) is never guessed.
    expect(checkScholarship(facts(), scheme({ regions: ["Kerala"] })).ok).toBe(false);
  });
  it("a passed deadline closes the route", () => {
    expect(checkScholarship(facts(), scheme({ deadline: "2026-11-30" }), { today: "2026-12-17" }).ok).toBe(false);
    expect(checkScholarship(facts(), scheme({ deadline: "2027-01-15" }), { today: "2026-12-17" }).ok).toBe(true);
  });
  it("when something already fails, an unknown is not worth asking about", () => {
    const c = checkScholarship(facts({ citizenships: [], ibPredicted: 30 }), scheme({ minIb: 38, citizenshipsAllowed: ["India"] }));
    expect(c.ok).toBe(false); expect(c.failed.length).toBe(1);
  });
});

// ---- The engine ---------------------------------------------------------------
const uni = (id: string, o: Partial<FitUniversity> = {}): FitUniversity => ({
  id, name: `Uni ${id}`, country: "United States", setting: "urban", acceptanceRate: 30, typicalIbPoints: 38, qsRank: 80,
  tuition: 60_000, currency: "USD", studentFacultyRatio: "10:1", courses: ["Chemistry", "Economics", "Computer Science"], ...o,
});
const student = (o: Partial<FitStudent> = {}): FitStudent => ({
  ibPredicted: 38, predicted: {},
  preferences: { majors: ["Chemistry"], countries: [], setting: null, budgetSensitive: true, smallClasses: false, noteInterests: [] },
  aidNeeded: true, citizenships: ["India"], residency: "India", familyIncomeBand: "10k_30k", ...o,
});
const fullNeedForAll = { needBlindInternational: true, meetsFullNeedInternational: true, meetsFullNeedDomestic: true, sourceUrl: "https://example.edu/aid" };
const domesticOnly = { needBlindInternational: false, meetsFullNeedInternational: false, meetsFullNeedDomestic: true, sourceUrl: "https://example.edu/aid" };

describe("institutional funding routes", () => {
  it("a US citizen gets the domestic full-need route, labelled with funding", () => {
    const r = scoreUniversityFit(student({ citizenships: ["India", "United States"] }), uni("a", { aidPolicy: domesticOnly }));
    expect(r.funding?.map((f) => f.kind)).toEqual(["domestic_full_need"]);
    expect(r.label).toMatch(/with funding$/);
    expect(r.funding![0]!.qualifiesBecause.join()).toMatch(/US citizen/);
  });
  it("a green card holder counts as domestic", () => {
    expect(scoreUniversityFit(student({ citizenships: ["India", "US green card"] }), uni("a", { aidPolicy: domesticOnly })).funding?.[0]?.kind).toBe("domestic_full_need");
  });
  it("an international student gets no domestic-only route", () => {
    const r = scoreUniversityFit(student(), uni("a", { aidPolicy: domesticOnly }));
    expect(r.funding).toEqual([]); expect(r.label).not.toMatch(/funding/);
  });
  it("need-blind AND full need for internationals is a route; either alone is not", () => {
    expect(scoreUniversityFit(student(), uni("a", { aidPolicy: fullNeedForAll })).funding?.[0]?.kind).toBe("international_full_need");
    expect(scoreUniversityFit(student(), uni("a", { aidPolicy: { ...fullNeedForAll, needBlindInternational: false } })).funding).toEqual([]);
    expect(scoreUniversityFit(student(), uni("a", { aidPolicy: { ...fullNeedForAll, meetsFullNeedInternational: null } })).funding).toEqual([]);
  });
  it("domestic full need is only for US universities", () => {
    expect(scoreUniversityFit(student({ citizenships: ["United Kingdom"] }), uni("a", { country: "United Kingdom", aidPolicy: domesticOnly })).funding).toEqual([]);
  });
  it("unknown citizenship returns a question instead of a route", () => {
    const r = scoreUniversityFit(student({ citizenships: [] }), uni("a", { aidPolicy: fullNeedForAll }));
    expect(r.funding).toEqual([]); expect(r.fundingQuestions).toEqual(["citizenship"]); expect(r.label).toBe("Target");
  });
  it("no aid needed: no routes, no questions", () => {
    const r = scoreUniversityFit(student({ aidNeeded: false, citizenships: [] }), uni("a", { aidPolicy: fullNeedForAll }));
    expect(r.funding).toEqual([]); expect(r.fundingQuestions).toEqual([]);
  });
  it("low verified tuition at a public university is a route; private or costly is not", () => {
    const pub = { country: "Switzerland", schoolType: "public" as const, tuition: 1_500, currency: "CHF" };
    expect(scoreUniversityFit(student(), uni("a", pub)).funding?.[0]?.kind).toBe("low_public_tuition");
    expect(scoreUniversityFit(student(), uni("a", { ...pub, schoolType: "private" })).funding).toEqual([]);
    expect(scoreUniversityFit(student(), uni("a", { ...pub, tuition: 30_000 })).funding).toEqual([]);
    expect(scoreUniversityFit(student(), uni("a", { ...pub, tuition: null })).funding).toEqual([]);
  });
  it("aid follows admission: a far academic reach gets no route, and says why", () => {
    const r = scoreUniversityFit(student({ ibPredicted: 32 }), uni("a", { typicalIbPoints: 40, aidPolicy: fullNeedForAll }));
    expect(r.funding).toEqual([]); expect(r.fundingNotAttached?.join()).toMatch(/aid follows admission/);
    // ...unless a published SAT range says otherwise.
    expect(scoreUniversityFit(student({ ibPredicted: 32, sat: 1500 }), uni("a", { typicalIbPoints: 40, satTotalRange: { min: 1450, max: 1550 }, aidPolicy: fullNeedForAll })).funding?.length).toBe(1);
  });
  it("no verified entry requirement, selectivity or test range: unknown admissibility is not a pass", () => {
    const bare = { typicalIbPoints: null, acceptanceRate: null, qsRank: null, satTotalRange: null, ibByCourse: [], aidPolicy: fullNeedForAll };
    const r = scoreUniversityFit(student({ ibPredicted: 30, sat: 1180 }), uni("a", bare));
    expect(r.funding).toEqual([]);
    expect(r.fundingNotAttached?.join()).toMatch(/no verified entry requirement/);
    // The same university with a published requirement the student meets does attach it.
    expect(scoreUniversityFit(student({ ibPredicted: 39 }), uni("a", { ...bare, typicalIbPoints: 38 })).funding?.[0]?.kind).toBe("international_full_need");
  });
  it("a SAT below the published range blocks the route at a very selective university", () => {
    const r = scoreUniversityFit(student({ ibPredicted: null, sat: 1250 }), uni("a", { acceptanceRate: 5, typicalIbPoints: null, satTotalRange: { min: 1500, max: 1570 }, aidPolicy: fullNeedForAll }));
    expect(r.funding).toEqual([]);
  });
  it("scholarships attach only when eligible", () => {
    const u = uni("a", { fundingSchemes: [scheme({ citizenshipsAllowed: ["India"], incomeCap: 50_000, incomeCapCurrency: "USD" })] });
    expect(scoreUniversityFit(student(), u).funding?.[0]?.route).toMatch(/Northfield Access Award/);
    expect(scoreUniversityFit(student({ citizenships: ["Brazil"] }), u).funding).toEqual([]);
    expect(scoreUniversityFit(student({ familyIncomeBand: "over_200k" }), u).funding).toEqual([]);
    expect(scoreUniversityFit(student({ familyIncomeBand: null }), u).fundingQuestions).toEqual(["family_income"]);
  });
  it("with a verified route the budget stops being a penalty", () => {
    const pricey = uni("a", { tuition: 70_000 });
    const without = scoreUniversityFit(student(), pricey);
    const withRoute = scoreUniversityFit(student(), { ...pricey, aidPolicy: fullNeedForAll });
    expect(withRoute.fitPct).toBeGreaterThan(without.fitPct);
    expect(withRoute.reasons.some((r) => r.code === "budget" && r.polarity === "negative")).toBe(false);
    expect(without.reasons.some((r) => r.code === "budget" && r.polarity === "negative")).toBe(true);
  });
  it("a reach keeps its band and gains the funding label", () => {
    expect(scoreUniversityFit(student(), uni("a", { acceptanceRate: 6, aidPolicy: fullNeedForAll })).label).toBe("Reach with funding");
    expect(scoreUniversityFit(student({ ibPredicted: 39 }), uni("a", { aidPolicy: fullNeedForAll })).label).toBe("Target with funding");
  });
  it("never a route for an ineligible student, across every fixture combination", () => {
    const policies = [null, fullNeedForAll, domesticOnly];
    const schemes = [[], [scheme({ citizenshipsAllowed: ["Kenya"] })], [scheme({ minIb: 44 })], [scheme({ incomeCap: 5_000, incomeCapCurrency: "USD" })]];
    for (const aidPolicy of policies) for (const fundingSchemes of schemes) {
      const r = scoreUniversityFit(student({ ibPredicted: 30, citizenships: ["India"], familyIncomeBand: "60k_100k" }), uni("x", { typicalIbPoints: 40, aidPolicy, fundingSchemes }));
      expect(r.funding).toEqual([]);
    }
  });
});

describe("SAT, prestige, career and entrance exams", () => {
  const base = student({ aidNeeded: false });
  it("SAT against a published range adds evidence; without a range it changes nothing", () => {
    const u = uni("a", { typicalIbPoints: null, qsRank: null, acceptanceRate: 40, satTotalRange: { min: 1350, max: 1480 } });
    const none = scoreUniversityFit(base, u).academic;
    expect(scoreUniversityFit({ ...base, sat: 1520 }, u).academic).toBeGreaterThan(none);
    expect(scoreUniversityFit({ ...base, sat: 1200 }, u).band).toBe("reach");
    const noRange = uni("b");
    expect(scoreUniversityFit({ ...base, sat: 1520 }, noRange).fitPct).toBe(scoreUniversityFit(base, noRange).fitPct);
  });
  it("ACT counts the same way", () => {
    const u = uni("a", { actCompositeRange: { min: 30, max: 34 } });
    expect(scoreUniversityFit({ ...base, act: 35 }, u).academic).toBeGreaterThan(scoreUniversityFit(base, u).academic);
  });
  it("prestige priority moves weight towards rank; unanswered leaves scores as they were", () => {
    const top = uni("top", { qsRank: 8, typicalIbPoints: 40 }); const mid = uni("mid", { qsRank: 250, typicalIbPoints: 36 });
    const order = (p: FitStudent) => rankFits([top, mid].map((u) => scoreUniversityFit(p, u)), "matches").map((r) => r.universityId);
    expect(order({ ...base, prestigePriority: "low" })).toEqual(["mid", "top"]);
    expect(order({ ...base, prestigePriority: "high" })).toEqual(["top", "mid"]);
    expect(scoreUniversityFit({ ...base, prestigePriority: null }, top).fitPct).toBe(scoreUniversityFit(base, top).fitPct);
  });
  it("a career goal adds course fit", () => {
    const law = uni("law", { courses: ["Law", "History"] }); const chem = uni("chem", { courses: ["Chemistry"] });
    const s = { ...base, preferences: { ...base.preferences, majors: [] }, careerGoal: "Corporate lawyer" };
    expect(scoreUniversityFit(s, law).fitPct).toBeGreaterThan(scoreUniversityFit(s, chem).fitPct);
    expect(scoreUniversityFit(s, law).reasons.some((r) => r.code === "career_course")).toBe(true);
    // Text we cannot place adds nothing.
    expect(scoreUniversityFit({ ...base, careerGoal: "Not sure yet" }, law).fitPct).toBe(scoreUniversityFit(base, law).fitPct);
  });
  it("a missing entrance exam: noted, a reach, and not a likely option", () => {
    const u = uni("iit", { country: "India", entranceExams: [{ exam: "JEE Advanced", requiredFor: "BTech admission", sourceUrl: "https://example.ac.in/admissions" }] });
    const missing = scoreUniversityFit(base, u);
    expect(missing.missingExams).toEqual(["JEE Advanced"]); expect(missing.band).toBe("reach"); expect(missing.likely).toBe(false);
    expect(missing.reasons.some((r) => r.code === "entrance_exam_missing")).toBe(true);
    expect(rankFits([missing], "competitive")).toEqual([]);
    const taken = scoreUniversityFit({ ...base, testsOnRecord: ["JEE (Advanced) mock", "IB Predicted"] }, u);
    expect(taken.likely).toBe(true); expect(taken.fitPct).toBeGreaterThan(missing.fitPct);
  });
  it("exam names match loosely but not wrongly", () => {
    expect(examOnRecord("CLAT", ["CLAT 2027"])).toBe(true);
    expect(examOnRecord("JEE Main", ["jee-main"])).toBe(true);
    expect(examOnRecord("CLAT", ["SAT"])).toBe(false);
  });
});

describe("recommend(): notes, questions and unprofiled universities", () => {
  it("returns flat funding notes, deduplicated questions, and names it has no profile for", () => {
    const unis = [uni("a", { aidPolicy: fullNeedForAll }), uni("b", { aidPolicy: fullNeedForAll }), uni("c", { fundingSchemes: [scheme({ universityId: "c", incomeCap: 50_000, incomeCapCurrency: "USD" })] })];
    const unknown = recommend(student({ citizenships: [], familyIncomeBand: null }), unis, { requested: ["Uni a", "Imaginary College"] });
    expect(unknown.fundingNotes).toEqual([]);
    expect(unknown.questions.map((q) => q.key)).toEqual(["citizenship", "family_income"]);
    expect(unknown.questions[0]!.text).toMatch(/citizenship/i);
    expect(unknown.noProfile).toEqual(["Imaginary College"]);

    const known = recommend(student(), unis);
    expect(known.fundingNotes.map((n) => n.university).sort()).toEqual(["Uni a", "Uni b", "Uni c"]);
    expect(known.fundingNotes[0]).toMatchObject({ route: expect.any(String), qualifiesBecause: expect.any(String) });
    expect(known.questions).toEqual([]);
  });
  it("external schemes with no destination are listed once, after eligibility", () => {
    const ext = [scheme({ id: "e1", universityId: null, citizenshipsAllowed: ["India"] }), scheme({ id: "e2", universityId: null, citizenshipsAllowed: ["Peru"] })];
    const r = recommend(student(), [uni("a")], { externalSchemes: ext });
    expect(r.externalRoutes.map((x) => x.scholarshipId)).toEqual(["e1"]);
  });
});

describe("profile plumbing", () => {
  it("reads SAT and ACT, never the PSAT or a section score", () => {
    expect(testScore({ SAT: 1490, PSAT: 1400 }, "SAT")).toBe(1490);
    expect(testScore({ PSAT: 1400 }, "SAT")).toBeNull();
    expect(testScore({ "SAT Math": 780 }, "SAT")).toBeNull();
    expect(testScore({ ACT: "33" }, "ACT")).toBe(33);
  });
  it("builds the new FitStudent fields from the bundle", () => {
    const b = {
      audience: "student", priorities: { top_priority: null, location_pref: null, financial_aid_needed: true, culture_pref: null },
      profile: { intended_major: "Economics", career_interest: "Public policy", subjects: [], hobbies: [], preferred_countries: [], test_scores: { SAT: 1480, "IB Predicted": 39, "CLAT": 92 },
        citizenships: ["India", "OCI"], residency: "India", family_income_band: "30k_60k", prestige_priority: "high" },
      shortlist: [], applications: [], notes: [], compass: null,
    } as StudentContextBundle;
    expect(toFitStudent(b)).toMatchObject({ sat: 1480, ibPredicted: 39, aidNeeded: true, prestigePriority: "high", careerGoal: "Public policy", citizenships: ["India", "OCI"], familyIncomeBand: "30k_60k", testsOnRecord: ["SAT", "IB Predicted", "CLAT"] });
  });
  it("parses the funding form", () => {
    const f = new FormData();
    for (const c of ["India", "oci", "India", " "]) f.append("citizenships", c);
    f.set("residency", "India"); f.set("family_income_band", "prefer_not_to_say"); f.set("prestige_priority", "medium"); f.set("career_goal", "  Climate scientist ");
    expect(parseFundingProfile(f)).toEqual({ update: { citizenships: ["India", "OCI"], residency: "India", family_income_band: "prefer_not_to_say", prestige_priority: "medium", career_interest: "Climate scientist" } });
    const bad = new FormData(); bad.set("family_income_band", "rich");
    expect(parseFundingProfile(bad)).toHaveProperty("error");
    expect(parseFundingProfile(new FormData())).toEqual({ update: {} });
  });
  it("the income bands cover the range without gaps", () => {
    const real = INCOME_BANDS.filter((b) => b.value !== "prefer_not_to_say");
    for (let i = 1; i < real.length; i++) expect(real[i]!.minUsd).toBe(real[i - 1]!.maxUsd);
  });
});

describe("entrance exams apply only where the official conditions say (Stage 17 Phase 2)", () => {
  const exam = (appliesIf: Parameters<typeof examApplies>[0]["appliesIf"]) => ({ exam: "Fictional Entrance Test", requiredFor: "x", sourceUrl: "https://example.edu/e", appliesIf });
  it("no conditions: applies to everyone", () => expect(examApplies(exam(null), { ibPredicted: 44, citizenships: ["India"], curriculum: "IB" })).toBe(true));
  it("an IB threshold waives it at or above, applies below or when unknown", () => {
    const e = exam({ curriculum: ["IB"], ibBelow: 38 });
    expect(examApplies(e, { ibPredicted: 39, curriculum: "IB" })).toBe(false);
    expect(examApplies(e, { ibPredicted: 36, curriculum: "IB" })).toBe(true);
    expect(examApplies(e, { ibPredicted: null, curriculum: null })).toBe(true);
  });
  it("a curriculum condition doesn't apply to another curriculum", () => expect(examApplies(exam({ curriculum: ["Indian board"] }), { ibPredicted: 35, curriculum: "IB" })).toBe(false));
  it("citizenship conditions pick the right one of two alternatives, and unknown applies", () => {
    const national = exam({ citizenships: ["India"] }); const intl = exam({ citizenshipsNot: ["India"] });
    expect([examApplies(national, { ibPredicted: 35, citizenships: ["India"] }), examApplies(intl, { ibPredicted: 35, citizenships: ["India"] })]).toEqual([true, false]);
    expect([examApplies(national, { ibPredicted: 35, citizenships: ["Canada"] }), examApplies(intl, { ibPredicted: 35, citizenships: ["Canada"] })]).toEqual([false, true]);
    expect(examApplies(national, { ibPredicted: 35, citizenships: [] })).toBe(true);
  });
  it("an IB student above the threshold is not marked as missing a conditional exam", () => {
    const u = uni("a", { entranceExams: [exam({ curriculum: ["IB"], ibBelow: 38 })] });
    expect(scoreUniversityFit(student({ ibPredicted: 40 }), u).missingExams).toEqual([]);
    expect(scoreUniversityFit(student({ ibPredicted: 35 }), u).missingExams).toEqual(["Fictional Entrance Test"]);
  });
});
