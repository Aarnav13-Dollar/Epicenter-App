import { describe, expect, it, vi } from "vitest";

let sub: string | null = "u1";
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getClaims: async () => ({ data: sub ? { claims: { sub } } : null }) } }) }));
const { once } = await import("./once");
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe("once", () => {
  it("runs a double submit a single time and gives both callers the same answer", async () => { let n = 0; const run = async () => ({ id: ++n }); const [a, b] = await Promise.all([once("x", [fd({ t: "1" })], run), once("x", [fd({ t: "1" })], run)]); expect(n).toBe(1); expect(a).toEqual(b); });
  it("different content is a different request", async () => { let n = 0; const run = async () => ({ id: ++n }); await Promise.all([once("y", [fd({ t: "1" })], run), once("y", [fd({ t: "2" })], run)]); expect(n).toBe(2); });
  it("never shares a result between two people", async () => { let n = 0; const run = async () => ({ id: ++n }); sub = "u1"; const a = await once("z", [1], run); sub = "u2"; const b = await once("z", [1], run); expect(a).not.toEqual(b); sub = "u1"; });
  it("a failure can be retried at once", async () => { let n = 0; const run = async () => (n++ ? { ok: true } : { error: "no" }); await once("e", [1], run); await new Promise((r) => setTimeout(r, 5)); expect(await once("e", [1], run)).toEqual({ ok: true }); });
  it("a throw can be retried at once", async () => { let n = 0; const run = async () => { if (!n++) throw new Error("x"); return { ok: true }; }; await expect(once("t", [1], run)).rejects.toThrow(); expect(await once("t", [1], run)).toEqual({ ok: true }); });
});
