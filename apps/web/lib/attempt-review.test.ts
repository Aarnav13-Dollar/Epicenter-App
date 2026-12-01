import { describe, expect, it } from "vitest";
import { answerLabel, resultLine } from "./attempt-review";

const s = (raw: number, max: number) => ({ raw, max, items: max });
describe("attempt review", () => {
  it("counts right answers for the reasoning test", () => {
    expect(resultLine("timed_choice", "reasoning", { attempt_id: "a", assessment_key: "reasoning", scores: { verbal: s(3, 4), matrix: s(1, 4) } })).toBe("4 of 8 right (verbal 3 of 4, abstract patterns 1 of 4)");
  });
  it("names the most chosen themes and never a level", () => {
    const line = resultLine("checklist", "interests", { attempt_id: "a", assessment_key: "interests", scores: { R: s(1, 10), I: s(9, 10), E: s(0, 10) } });
    expect(line).toBe("Most chosen: investigating (9 of 10), hands-on (1 of 10)");
  });
  it("shows nothing numeric for personality", () => expect(resultLine("likert", "personality", { attempt_id: "a", assessment_key: "personality", scores: { extraversion: s(30, 50) } })).toBe("Finished"));
  it("puts answers into words, and a blank is a blank", () => {
    expect(answerLabel({ options: [{ value: "1", label: "Very inaccurate" }] }, "likert", "1")).toBe("Very inaccurate");
    expect(answerLabel({ options: [] }, "checklist", "no")).toBe("Not chosen");
    expect(answerLabel({ options: [] }, "timed_choice", "")).toBeNull();
  });
});
