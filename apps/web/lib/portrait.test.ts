import { describe, expect, it } from "vitest";
import { computeCompass, forFamily, inVoice, isGroundedClaim, keepsLabel, plainCompass, quotable, type CompassInput } from "@epicenter/ai";

const sc = (o: Record<string, number>, max: number) => Object.fromEntries(Object.entries(o).map(([k, raw]) => [k, { raw, max, items: max }]));
const INPUT: CompassInput = {
  interests: sc({ R: 3, I: 9, A: 3, S: 8, E: 6, C: 3 }, 10), personality: sc({ extraversion: 40, agreeableness: 40, conscientiousness: 30, emotional_stability: 10, intellect: 45 }, 50),
  reasoning: sc({ verbal: 3, numerical: 4, matrix: 4, spatial: 2 }, 4),
  story: [{ question: "What do you lose track of time doing?", answer: "Working out why prices change. I once tracked vegetable prices." }, { question: "Problem?", answer: "Why some neighbourhoods get buses and others wait an hour." }],
  major: "Economics", life: { setting: "big_city", size: "large", teaching: "discussion", breadth: "single", venture: "want", region: "uk", budget: "under_30k", work: "internships", social: "societies" },
  lifeScores: sc({ initiative: 17, risk_taking: 15 }, 20),
};
const facts = computeCompass(INPUT); const sentences = facts.portrait!;
const text = sentences.map((s) => s.text).join(" ");
describe("the portrait", () => {
  it("covers place, learning, energy, entrepreneurship and who they are against what they aim for", () => {
    expect([...new Set(sentences.map((s) => s.part))].sort()).toEqual(["aim", "core", "energy", "learning", "place", "venture"]);
    expect(text).toContain("big city"); expect(text).toContain("entrepreneurial streak"); expect(text).toContain("Economics");
  });
  it("grounds every sentence in real evidence, and adds no number", () => {
    for (const s of sentences) expect(isGroundedClaim(s.text, s.evidence, facts.evidence), s.text).toBe(true);
  });
  it("never mixes what was told with what was measured", () => {
    for (const s of sentences) {
      if (s.kind === "told") expect(s.evidence.every((e) => /^[LSP]-/.test(e)), s.id).toBe(true);
      else expect(s.evidence.some((e) => /^[IRTO]-/.test(e)), s.id).toBe(true);
    }
    for (const s of sentences.filter((x) => x.kind === "told")) expect(s.text).not.toMatch(/suggest/);
  });
  it("is silent about what was not measured or asked", () => {
    expect(computeCompass({}).portrait).toEqual([]);
    const only = computeCompass({ life: { setting: "any", venture: "no" } }).portrait!;
    expect(only).toEqual([]);
  });
  it("changes when one answer changes", () => {
    const other = computeCompass({ ...INPUT, life: { ...INPUT.life, setting: "small_town" } }).portrait!.map((s) => s.text).join(" ");
    expect(other).toContain("small town"); expect(other).not.toContain("big city");
  });
  it("never mentions mood, and quotes word for word or not at all", () => {
    expect(text).not.toMatch(/stab|anxi|calm(er)? person|worr/i);
    expect(quotable('He said "no" once.')).toBeNull(); expect(quotable("Short.")).toBeNull();
  });
  it("reads naturally in the third person, with singular they and no leftover 'you'", () => {
    for (const s of sentences) { const t = inVoice(s, { audience: "counsellor", name: "Aniruddh" }).replace(/"[^"]*"/g, ""); expect(t, t).not.toMatch(/\byou(r|rs|rself)?\b/i); expect(t, t).not.toMatch(/\b(he|she|his|her|him)\b/i); expect(t, t).not.toMatch(/them (are|want|start|think)|\b(that|when|if) them\b|\b(know|around) they\b/); }
  });
  it("a family never reads the student's story word for word", () => {
    const f = forFamily(sentences, "Aniruddh"); const t = f.map((s) => s.text).join(" ");
    expect(t).not.toContain("prices change"); expect(t).toContain("Aniruddh told us"); expect(f.length).toBeGreaterThan(5);
  });
  it("a reworded sentence must keep its label", () => {
    expect(keepsLabel("You told us you love cities.", "told")).toBe(true); expect(keepsLabel("You clearly love cities.", "told")).toBe(false);
    expect(keepsLabel("Your answers suggest curiosity.", "suggests")).toBe(true); expect(keepsLabel("You are curious.", "suggests")).toBe(false);
  });
  it("is part of the Compass even with no model", () => { expect(plainCompass(facts, "student").portrait).toHaveLength(sentences.length); for (const s of sentences) if (process.env.SHOW) console.info(`${s.part} ${s.kind}: ${s.text}\n    ${inVoice(s, { audience: "family", name: "Aniruddh" })}`); });
});
