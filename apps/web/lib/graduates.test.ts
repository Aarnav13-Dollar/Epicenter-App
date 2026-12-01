import { describe, expect, it } from "vitest";
import { canEmbed, displayName } from "./graduates";

describe("graduates", () => {
  it("hides the name when asked to", () => { const g = { full_name: "A Student", anonymise: true, graduation_year: 2026 }; expect(displayName(g)).toBe("Graduate, class of 2026"); expect(displayName({ ...g, anonymise: false })).toBe("A Student"); });
  it.each([["https://a.b/brief.pdf", true], ["https://a.b/brief.pdf?x=1", true], ["http://a.b/brief.pdf", false], ["https://a.b/page", false], [null, false]])("%s", (u, want) => expect(canEmbed(u)).toBe(want));
});
