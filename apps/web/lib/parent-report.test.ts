import { beforeEach, describe, expect, it, vi } from "vitest";

const generate = vi.fn<(o: { prompt: string }) => Promise<string>>();
vi.mock("@epicenter/ai", async (orig) => ({ ...(await orig<typeof import("@epicenter/ai")>()), generate: (o: { prompt: string }) => generate(o) }));
const { normaliseFacts, wordParentReport } = await import("./parent-report");

const facts = normaliseFacts({ month: "July", progress: { complete: 1, total: 5 }, done: ["Draft personal statement outline"], inProgress: ["Physics IA"], next: [{ title: "Physics IA", date: "2101-08-08" }], notes: [{ date: "2101-07-22", text: "Felix is on track with his IA." }] });
const rules = "In July, 1 roadmap item was confirmed complete: Draft personal statement outline. Roadmap progress: 1 of 5 tasks complete. Coming up: Physics IA (8 Aug).";

describe("monthly family report wording", () => {
  beforeEach(() => generate.mockReset());

  it("fills gaps in older facts so the queue never breaks", () => {
    expect(normaliseFacts(null)).toEqual({ month: "", monthStart: undefined, progress: undefined, done: [], inProgress: [], next: [], notes: [] });
  });

  it("sends Gemini the facts only and keeps grounded wording", async () => {
    generate.mockResolvedValue("In July the student completed 1 roadmap item, the personal statement outline, and has 1 of 5 tasks complete. Physics IA is in progress and due 8 August.");
    expect(await wordParentReport(facts, rules)).toMatch(/^In July/);
    expect(JSON.parse(generate.mock.calls[0]![0].prompt)).toEqual(facts);
  });

  it("drops wording that invents a number, uses an em dash, or reads like an essay", async () => {
    generate.mockResolvedValue("The student completed 3 items in July.");
    expect(await wordParentReport(facts, rules)).toBeNull();
    generate.mockResolvedValue("The student made progress — well done.");
    expect(await wordParentReport(facts, rules)).toBeNull();
    generate.mockResolvedValue(Array(40).fill("I have always loved physics and my journey began when I was young.").join(" "));
    expect(await wordParentReport(facts, rules)).toBeNull();
  });
});
