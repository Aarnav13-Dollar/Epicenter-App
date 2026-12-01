import { describe, expect, it } from "vitest";
import { firstName } from "./names";

describe("firstName", () => {
  it.each([["Lakshmi Venkataraman", "Lakshmi"], ["L. Venkataraman", "Venkataraman"], ["Dr. Lakshmi V", "Lakshmi"], ["A. K. Rao", "Rao"], ["A.K. Rao", "Rao"], ["Ms Priya Sharma", "Priya"], ["  Aniruddh  ", "Aniruddh"], ["l.venkataraman@indusdemo.test", "there"], ["L.", "there"], ["", "there"], [null, "there"]])("%s → %s", (n, want) => expect(firstName(n)).toBe(want));
  it("uses the given fallback", () => expect(firstName(null, "Your child")).toBe("Your child"));
});
