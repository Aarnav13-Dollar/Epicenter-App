import { describe, expect, it } from "vitest";
import { computeCompass, fieldAffinity, scoreBigFive, scoreReasoning, scoreRiasec, type Scores } from "../../../packages/ai/src/compass";
import { FIELDS, fieldById, fieldForMajor } from "../../../packages/ai/src/compass-fields";
import { isGroundedClaim, plainCompass } from "../../../packages/ai/src/generate-compass";
import { ASSESSMENTS, canon, rotations, visibility } from "../../../packages/db/seed/assessments/definitions.mjs";

const s = (o: Record<string, number>, max: number): Scores => Object.fromEntries(Object.entries(o).map(([k, raw]) => [k, { raw, max, items: max }]));
const analytical = s({ R: 7, I: 9, A: 2, S: 4, E: 3, C: 6 }, 10);
const reasoning = s({ verbal: 2, numerical: 4, matrix: 3, spatial: 4 }, 4);

describe("scoring", () => {
  it("RIASEC gives six scores and a top-3 code", () => {
    const r = scoreRiasec(analytical);
    expect(r.code).toBe("IRC"); expect(r.scores.A).toBe(2);
  });
  it("breaks RIASEC ties in a fixed order and spots a flat profile", () => {
    expect(scoreRiasec(s({ R: 5, I: 5, A: 5, S: 5, E: 5, C: 5 }, 10))).toMatchObject({ code: "RIA", flat: true });
  });
  it("Big Five gives five scores", () => expect(Object.keys(scoreBigFive(s({ extraversion: 30, agreeableness: 40, conscientiousness: 20, emotional_stability: 25, intellect: 44 }, 50)))).toHaveLength(5));
  it("reasoning reports counts and only relative strengths", () => {
    expect(scoreReasoning(reasoning).strongest).toEqual(["numerical", "spatial"]);
    expect(scoreReasoning(s({ verbal: 2, numerical: 2, matrix: 2, spatial: 2 }, 4)).strongest).toEqual([]);
  });
});

describe("instruments", () => {
  const by = (k: string) => (ASSESSMENTS as any[]).find((a) => a.key === k);
  it("have the published shape", () => {
    expect(by("interests").items).toHaveLength(60); expect(by("personality").items).toHaveLength(50); expect(by("reasoning").items).toHaveLength(16);
    for (const f of ["extraversion", "agreeableness", "conscientiousness", "emotional_stability", "intellect"])
      expect(by("personality").items.filter((i: { scale: string }) => i.scale === f)).toHaveLength(10);
  });
  it("every reasoning item has one key among distinct options", () => {
    for (const i of by("reasoning").items) {
      const opts = i.options.map((o: { label?: string; figure?: unknown }) => JSON.stringify(o.label ?? o.figure));
      expect(new Set(opts).size).toBe(opts.length);
      expect(i.options.map((o: { value: string }) => o.value)).toContain(Object.keys(i.points)[0]);
    }
  });
  it("every 3D item has exactly one true rotation, and it is the key", () => {
    for (const i of by("reasoning").items.filter((x: { section: string }) => x.section === "spatial")) {
      const turns = new Set(rotations(i.figure.cubes).map((c: unknown) => JSON.stringify(c)));
      const right = i.options.filter((o: { figure: { cubes: number[][] } }) => turns.has(JSON.stringify(canon(o.figure.cubes))));
      for (const c of [i.figure, ...i.options.map((o: { figure: unknown }) => o.figure)]) expect(visibility(c.cubes)).toBeGreaterThanOrEqual(2);
      expect(right.map((o: { value: string }) => o.value)).toEqual(Object.keys(i.points));
    }
  });
});

describe("fields", () => {
  it.each([["Sociology", "sociology"], ["Computational social science", "computational_social_science"], ["Biochemistry", "biology"], ["Mechanical Engineering", "mechanical"], ["Computer Science", "computer_science"], ["Underwater basketry", undefined]])("%s", (m, id) => expect(fieldForMajor(m)?.id).toBe(id));
  it("ids are unique and codes have three different letters", () => {
    expect(new Set(FIELDS.map((x) => x.id)).size).toBe(FIELDS.length);
    for (const x of FIELDS) expect(new Set(x.code).size).toBe(3);
  });
  it("cannot score a field with no results", () => expect(fieldAffinity(fieldById("law")!)).toBeNull());
});

describe("gaps and bridges", () => {
  it("Sociology with analytical and spatial signals gets 2 to 4 bridges, including computational social science", () => {
    const f = computeCompass({ interests: analytical, reasoning, major: "Sociology" });
    expect(f.gap).not.toBeNull();
    expect(f.bridges.length).toBeGreaterThanOrEqual(2); expect(f.bridges.length).toBeLessThanOrEqual(4);
    expect(f.bridges.map((b) => b.fieldId)).toEqual(expect.arrayContaining(["computational_social_science", "urban_planning"]));
    expect(f.bridges.map((b) => b.fieldId)).not.toContain("sociology");
  });
  it("finds no gap when the signals agree with the stated field", () => expect(computeCompass({ interests: analytical, reasoning, major: "Computer Science" }).gap).toBeNull());
  it("finds no gap on a flat profile or without an interests test", () => {
    expect(computeCompass({ interests: s({ R: 5, I: 5, A: 5, S: 5, E: 5, C: 5 }, 10), major: "Sociology" }).gap).toBeNull();
    expect(computeCompass({ reasoning, major: "Sociology" }).gap).toBeNull();
  });
});

describe("grounding", () => {
  const ev = [{ id: "I-I", text: "Interest in investigating: 9 of 10 activities chosen" }, { id: "S-1", text: 'the student wrote: "I lose track of time mapping bus routes."' }];
  it.each([
    ["Chose 9 of 10 investigative activities.", ["I-I"], true],
    ["Scored 8 of 10.", ["I-I"], false],
    ["Loves investigating.", [], false],
    ["Loves investigating.", ["I-X"], false],
    ["You should be a scientist.", ["I-I"], false],
    ["In the top percentile.", ["I-I"], false],
    ['They wrote about "mapping bus routes".', ["S-1"], true],
    ['They wrote about "rocket engines".', ["S-1"], false],
  ])("%s", (t, ids, ok) => expect(isGroundedClaim(t, ids, ev)).toBe(ok));
  it("the plain version is complete, cites only real evidence and offers three starters", () => {
    const f = computeCompass({ interests: analytical, reasoning, major: "Sociology", story: [{ question: "q", answer: "maps" }] });
    const c = plainCompass(f);
    expect(c.starters).toHaveLength(3);
    for (const x of [...c.summary, ...c.interests, ...c.reasoning, ...c.starters, ...c.bridges.map((b) => b.claim)]) {
      expect(x.evidence.length).toBeGreaterThan(0);
      expect(x.evidence.every((id) => f.evidence.some((e) => e.id === id))).toBe(true);
    }
  });
  it("a letter nobody ticked is never a theme", () => {
    const c = plainCompass(computeCompass({ interests: s({ R: 2, I: 3, A: 0, S: 0, E: 0, C: 0 }, 10) }));
    expect(c.interests.map((x) => x.evidence[0])).toEqual(["I-I", "I-R"]);
  });
  it("private notes are marked and separable", () => {
    const f = computeCompass({ notes: [{ visibility: "shared", text: "a" }, { visibility: "private", text: "SECRET" }] });
    expect(f.evidence.filter((e) => e.text.includes("SECRET")).map((e) => e.id)).toEqual(["X-2"]);
  });
});
