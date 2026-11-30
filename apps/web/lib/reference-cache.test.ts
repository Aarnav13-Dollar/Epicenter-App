import { beforeEach, describe, expect, it } from "vitest";
import { clearReference, reference } from "./reference-cache";

describe("reference cache", () => {
  beforeEach(clearReference);
  it("loads once, then serves from memory", async () => { let n = 0; const load = async () => [++n]; expect(await reference("a", load)).toEqual([1]); expect(await reference("a", load)).toEqual([1]); });
  it("never keeps an empty answer", async () => { let n = 0; const load = async () => (n++ ? [1] : []); expect(await reference("b", load)).toEqual([]); expect(await reference("b", load)).toEqual([1]); });
  it("hands out copies, so one request cannot change another's data", async () => { const load = async () => [{ x: 1 }]; await reference("c", load); const one = await reference("c", load); one[0]!.x = 9; expect((await reference("c", load))[0]!.x).toBe(1); });
});
