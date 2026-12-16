import { describe, expect, it } from "vitest";
import { aiEnabled } from "@epicenter/ai";

describe("aiEnabled", () => {
  const key = { GEMINI_API_KEY: "x" };
  it("is off without a key, under tests, or when switched off", () => {
    expect(aiEnabled("clean_up", {})).toBe(false);
    expect(aiEnabled("clean_up", { ...key, EPICENTER_AI: "off" })).toBe(false);
    expect(aiEnabled("clean_up", { ...key, VITEST: "true" })).toBe(false);
    expect(aiEnabled("clean_up", { ...key, AI_FEATURES: "none" })).toBe(false);
  });
  it("keeps older features on by default and Stage 16 features off", () => {
    expect(aiEnabled("clean_up", key)).toBe(true);
    expect(aiEnabled("student_chat", key)).toBe(false);
  });
  it("turns Stage 16 features on by name or with all", () => {
    expect(aiEnabled("student_chat", { ...key, AI_FEATURES: "parent_report, student_chat" })).toBe(true);
    expect(aiEnabled("transcript_extraction", { ...key, AI_FEATURES: "all" })).toBe(true);
  });
});
