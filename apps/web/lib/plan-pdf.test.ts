import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareVersions, planHash, termOf, type PlanPdfData } from "./plan-pdf-data";
import { renderPlanPdf } from "./plan-pdf";

const D: PlanPdfData = { name: "Aniruddh Kulkarni", grade: 11, term: "Autumn 2026", stage: "Grade 11", major: "Economics", career: null, countries: ["United Kingdom"], hobbies: [], portrait: [{ id: "place", part: "place", kind: "told", text: "You told us you want to live in a big city." }], subjects: [{ name: "Economics HL", predicted: 6 }, { name: "History HL", predicted: null }], ibTotal: 38, scores: [["PSAT", "1380"]], activities: [{ activity: "Model UN", role: "Delegate", duration: "2 yrs" }], achievements: [{ title: "Essay prize", level: "national", date: "2026-05-01", description: null }], plan: Array.from({ length: 12 }, (_, i) => ({ horizon: (["now", "next", "later"] as const)[i % 3]!, title: `Item ${i}`, date: i % 2 ? "2027-01-10" : null, dateKind: "suggested", hours: 10, reasons: ["Because of a reason that is reasonably long", "Another"] })), universities: [{ name: "LSE", course: "Economics", country: null, category: "reach" }] };
describe("profile plan PDF", () => {
  it.each([[true], [false]])("renders, preview %s, with no fallback typeface inside", async (preview) => {
    const b = await renderPlanPdf(D, { preview, approvedAt: "2026-12-01T10:00:00Z", approver: "Lakshmi Venkataraman" });
    expect(b.subarray(0, 5).toString()).toBe("%PDF-"); expect(b.length).toBeGreaterThan(8000);
    if (process.env.OUT) writeFileSync(`${process.env.OUT}/plan-${preview}.pdf`, b); 
    const fonts = [...b.toString("latin1").matchAll(/\/BaseFont \/(\S+)/g)].map((m) => m[1]!); expect(fonts.length).toBeGreaterThan(0); for (const f of fonts) expect(f).not.toMatch(/Helvetica|Times|Courier/);
    const pages = b.toString("latin1").match(/\/Type \/Page\b(?!s)/g)!.length; expect(pages).toBeGreaterThanOrEqual(2); expect(pages).toBeLessThanOrEqual(6);
  });
  // A subset built from a WOFF2 file passes every other check and is unreadable.
  it.each(["400", "500", "700"])("Satoshi %s is TrueType with a glyph table a PDF reader can use", (w) => {
    const f = readFileSync(new URL(`../app/fonts/pdf/Satoshi-${w}.ttf`, import.meta.url));
    expect([0x00010000, 0x4f54544f]).toContain(f.readUInt32BE(0));
    const tables = Array.from({ length: f.readUInt16BE(4) }, (_, i) => f.toString("latin1", 12 + i * 16, 16 + i * 16)); expect(tables.some((t) => t === "glyf" || t === "CFF ")).toBe(true);
  });
  it("renders an almost empty profile", async () => expect((await renderPlanPdf({ ...D, portrait: [], subjects: [], ibTotal: null, scores: [], activities: [], achievements: [], plan: [], universities: [], major: null, countries: [] }, { preview: true })).length).toBeGreaterThan(2000));
  it("a suggested date moving on is not a change; a deadline is", () => {
    const move = (dateKind: string, date: string) => planHash({ ...D, plan: [{ ...D.plan[0]!, dateKind, date }] });
    expect(move("suggested", "2027-01-01")).toBe(move("suggested", "2027-01-02")); expect(move("deadline", "2027-01-01")).not.toBe(move("deadline", "2027-01-02"));
  });
  it("names the term", () => { expect(termOf("2026-12-01")).toBe("Autumn 2026"); expect(termOf("2027-03-01")).toBe("Spring 2027"); expect(termOf("2027-06-01")).toBe("Summer 2027"); });
  it("compares with the copy before", () => { expect(compareVersions(D, null)).toEqual(["First approved copy"]); expect(compareVersions(D, { ...D, ibTotal: 36, activities: [] })).toEqual(["IB prediction 36 to 38", "1 more activity"]); });
});
