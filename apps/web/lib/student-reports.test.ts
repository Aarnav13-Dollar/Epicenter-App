import { describe, expect, it } from "vitest";
import { academicYear, byYear, recentYears, type StudentReport } from "./student-reports";

const R = (o: Partial<StudentReport>): StudentReport => ({ id: "1", student_id: "s", academic_year: "2026-27", kind: "other", title: "T", version: 1, storage_path: "s/1.pdf", shared_with_student: false, shared_with_family: false, uploaded_at: "2026-12-01", uploader: null, ...o });
describe("student reports", () => {
  it.each([["2026-12-01", "2026-27"], ["2027-07-31", "2026-27"], ["2027-08-01", "2027-28"], ["2099-09-01", "2099-00"]])("%s is %s", (d, y) => expect(academicYear(d)).toBe(y));
  it("lists recent years", () => expect(recentYears("2026-12-01", 3)).toEqual(["2026-27", "2025-26", "2024-25"]));
  it("organises by year, then kind, with versions together", () => { const r = byYear([R({ id: "a", title: "Predictions", kind: "predicted_grades" }), R({ id: "b", title: "predictions", kind: "predicted_grades", version: 2 }), R({ id: "c", academic_year: "2025-26" }), R({ id: "d", kind: "recommendation" })]); expect(r.map((y) => y.year)).toEqual(["2026-27", "2025-26"]); expect(r[0]!.groups.map((g) => [g.kind, g.versions.map((v) => v.version)])).toEqual([["recommendation", [1]], ["predicted_grades", [2, 1]]]); });
});
