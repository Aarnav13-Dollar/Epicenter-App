import { describe, expect, it } from "vitest";
import { entrepreneurial, lifeClause, lifePills, toUniversityLife } from "@epicenter/ai";
import { LIFE, LIFE_IPIP, LIFE_QUESTIONS } from "../../../packages/db/seed/assessments/definitions.mjs";

describe("University and life", () => {
  it("asks ten questions and eight statements, and every option is one the engine understands", () => {
    expect(LIFE_QUESTIONS).toHaveLength(10); expect(LIFE.items).toHaveLength(18);
    for (const [section, , options] of LIFE_QUESTIONS as [string, string, [string, string][]][]) for (const [value] of options) expect(toUniversityLife([{ section, value }]), `${section}:${value}`).toEqual({ [section]: value });
  });
  it("keys four initiative and four risk statements, reversing the negative ones", () => {
    for (const scale of ["initiative", "risk_taking"]) expect((LIFE_IPIP as string[][]).filter((x) => x[1] === scale)).toHaveLength(4);
    const push = (LIFE.items as { prompt: string; points?: Record<string, number> }[]).find((i) => i.prompt.startsWith("Need a push"))!;
    expect(push.points!["1"]).toBe(5); expect(push.points!["5"]).toBe(1);
  });
  it("drops an unknown answer, and says nothing about no preference", () => {
    expect(toUniversityLife([{ section: "setting", value: "moon" }])).toBeNull();
    expect(lifeClause("setting", { setting: "any" })).toBeNull();
    expect(lifePills({ setting: "big_city", region: "uk", breadth: "single", budget: "under_30k", climate: "any" })).toEqual(["Big city", "UK", "Single-subject", "Under £30k"]);
  });
  it("reads entrepreneurial orientation from several signals, never one", () => {
    const s = (raw: number, max: number) => ({ raw, max });
    expect(entrepreneurial({ venture: "started" }, { initiative: s(17, 20), risk_taking: s(15, 20) }, { E: s(2, 10) })).toMatchObject({ level: "strong", signals: ["L-venture", "O-initiative", "O-risk"] });
    expect(entrepreneurial({ venture: "no" }, { initiative: s(17, 20) })).toMatchObject({ level: "some" });
    expect(entrepreneurial(null)).toMatchObject({ level: "unclear", signals: [] });
  });
});
