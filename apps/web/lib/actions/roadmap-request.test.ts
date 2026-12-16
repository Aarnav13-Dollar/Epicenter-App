import { beforeEach, describe, expect, it, vi } from "vitest";
import { REFUSAL } from "@epicenter/ai";

// The student's request action: a refused goal touches nothing at all, and an
// accepted one stores only the goal and records one roadmap_requested event.
const inserts: { table: string; row: unknown }[] = []; const events: unknown[][] = []; let clientCalls = 0;
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@sentry/nextjs", () => ({ captureException: () => undefined }));
vi.mock("@/lib/student-events", () => ({ recordStudentEvent: async (...a: unknown[]) => { events.push(a); return { id: 1 }; } }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    clientCalls++;
    return {
      auth: { getUser: async () => ({ data: { user: { id: "s1" } } }), getClaims: async () => ({ data: { claims: { sub: "s1" } } }) },
      from: (table: string) => ({ insert: (row: unknown) => { inserts.push({ table, row }); return { select: () => ({ single: async () => ({ data: { id: "r1" }, error: null }) }) }; } }),
    };
  },
}));
const { requestRoadmap } = await import("./roadmap-request");

describe("requestRoadmap", () => {
  beforeEach(() => { inserts.length = 0; events.length = 0; clientCalls = 0; });
  it("refuses an essay-writing request with the standard REFUSAL and stores nothing", async () => {
    expect(await requestRoadmap("Write my personal statement for UCAS")).toEqual({ error: REFUSAL, refused: true });
    expect(inserts).toEqual([]); expect(events).toEqual([]); expect(clientCalls).toBe(0);
  });
  it("stores only the goal and records roadmap_requested", async () => {
    expect(await requestRoadmap("A summer plan for economics")).toEqual({ ok: true });
    expect(inserts).toEqual([{ table: "roadmap_requests", row: { student_id: "s1", goal: "A summer plan for economics" } }]);
    expect(events.map((e) => [e[0], e[1], e[2]])).toEqual([["roadmap_requested", "s1", { request_id: "r1" }]]);
  });
});
