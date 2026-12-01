import { describe, expect, it } from "vitest";
import { groupApplications, statusSummary, systemOf, type AppRow } from "./application-center";

const A = (id: string, student_id: string, o: Partial<AppRow> = {}): AppRow => ({ id, student_id, name: `Student ${student_id}`, status: "preparing", decision: null, university: `U${id}`, course: null, country: "United Kingdom", deadline: null, ...o });
const none = new Map<string, string | null>(); const T = "2026-12-01";
describe("application center", () => {
  const r = groupApplications([A("1", "b", { deadline: "2027-01-13" }), A("2", "a", { country: "United States", deadline: "2026-12-10" }), A("3", "b", { country: "Singapore", deadline: "2026-11-01" }), A("4", "b", { status: "submitted", deadline: "2026-12-02" })], none, T);
  it("one row per student, nearest deadline first", () => expect(r.map((s) => [s.studentId, s.apps.length])).toEqual([["a", 1], ["b", 3]]));
  it("splits by system and adds up", () => { expect(r[1]!.split).toEqual([["UCAS", 2], ["Other", 1]]); for (const s of r) expect(s.split.reduce((n, [, c]) => n + c, 0)).toBe(s.apps.length); });
  it("the next deadline ignores what is past or already sent", () => expect(r[1]!.next).toEqual({ date: "2027-01-13", university: "U1" }));
  it("a verified system beats the country", () => { expect(systemOf({ university: "MIT", country: "United States" }, new Map([["MIT", "MyMIT"]]))).toBe("Other"); expect(systemOf({ university: "X", country: "Ireland" }, none)).toBe("Other"); });
  it("summarises in plain words", () => expect(statusSummary([A("1", "a"), A("2", "a", { status: "submitted" }), A("3", "a", { status: "offer_received" }), A("4", "a", { status: "offer_received", decision: "accepted" })])).toBe("1 accepted · 1 offer · 1 submitted · 1 preparing"));
});
