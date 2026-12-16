import { describe, expect, it, vi } from "vitest";
import { createDebouncer, isEventTypeShape, scorersFor, STUDENT_EVENT_TYPES } from "@/lib/student-event-plan";

describe("scorersFor", () => {
  it("maps known types to the scores they move", () => {
    expect([...scorersFor(["shortlist_changed"])]).toEqual(["matches"]);
    expect(scorersFor(["document_uploaded"]).size).toBe(0);
  });
  it("unions several events", () => {
    expect([...scorersFor(["shortlist_changed", "enrolled"])].sort()).toEqual(["completeness", "matches"]);
  });
  it("re-scores everything for an unknown type", () => {
    expect([...scorersFor(["something_new"])].sort()).toEqual(["compass", "completeness", "matches"]);
  });
  it("every known type has a valid database shape", () => {
    for (const t of Object.keys(STUDENT_EVENT_TYPES)) expect(isEventTypeShape(t)).toBe(true);
    expect(isEventTypeShape("Bad-Type")).toBe(false);
    expect(isEventTypeShape("x")).toBe(false);
  });
});

describe("createDebouncer", () => {
  it("runs once per key with every item pushed inside the window", async () => {
    vi.useFakeTimers();
    const runs: [string, number[]][] = [];
    const push = createDebouncer<number>(400, async (k, items) => { runs.push([k, items]); });
    const a = push("s1", 1); push("s1", 2); push("s2", 9);
    vi.advanceTimersByTime(399);
    expect(runs).toEqual([]);
    const c = push("s1", 3);
    vi.advanceTimersByTime(400);
    await Promise.all([a, c]);
    expect(runs).toEqual([["s2", [9]], ["s1", [1, 2, 3]]]);
    vi.useRealTimers();
  });
  it("settles even when the run fails", async () => {
    vi.useFakeTimers();
    const push = createDebouncer<number>(10, async () => { throw new Error("boom"); });
    const p = push("k", 1);
    vi.advanceTimersByTime(10);
    await expect(p).resolves.toBeUndefined();
    vi.useRealTimers();
  });
  it("starts a fresh batch after a run", async () => {
    vi.useFakeTimers();
    const runs: number[][] = [];
    const push = createDebouncer<number>(10, async (_k, items) => { runs.push(items); });
    const p1 = push("k", 1); vi.advanceTimersByTime(10); await p1;
    const p2 = push("k", 2); vi.advanceTimersByTime(10); await p2;
    expect(runs).toEqual([[1], [2]]);
    vi.useRealTimers();
  });
});
