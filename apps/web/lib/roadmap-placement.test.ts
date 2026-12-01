import { describe, expect, it } from "vitest";
import { placeItem, seasonTitle } from "./roadmap-placement";

const T = "2026-12-01"; const ms = (...xs: string[]) => xs.map((title, i) => ({ id: String(i), title }));
describe("roadmap placement", () => {
  it.each([[11, "2027-06-10", "Summer before Grade 12"], [11, null, "Autumn of Grade 11"], [11, "2027-02-01", "Spring of Grade 11"], [11, "2027-10-01", "Autumn of Grade 12"], [12, "2027-06-01", "Summer after Grade 12"], [9, "2028-07-01", "Summer before Grade 11"], [11, "2025-01-01", "Autumn of Grade 11"]])("grade %s, %s → %s", (g, d, want) => expect(seasonTitle(g, d, T)).toBe(want));
  it("in June the grade has already moved on", () => expect(seasonTitle(12, "2027-07-01", "2027-06-20")).toBe("Summer before Grade 12"));
  it("reuses the same milestone, or the counsellor's own season one", () => {
    expect(placeItem(11, "2027-06-10", "super_curricular", ms("Summer before Grade 12"), T)).toEqual({ title: "Summer before Grade 12", milestoneId: "0" });
    expect(placeItem(11, "2027-06-10", "super_curricular", ms("Grade 11 — Getting Started", "Summer Tasks to do"), T)).toEqual({ title: "Summer Tasks to do", milestoneId: "1" });
  });
  it("falls back to the area, and never to another season or grade", () => {
    expect(placeItem(11, "2027-02-10", "community_impact", ms("CAS and community"), T).milestoneId).toBe("0");
    expect(placeItem(11, "2027-02-10", "community_impact", ms("Summer CAS"), T).milestoneId).toBeNull();
    expect(placeItem(11, "2027-06-10", "academic", ms("Summer before Grade 11"), T)).toEqual({ title: "Summer before Grade 12", milestoneId: null });
  });
});
