import { describe, expect, it } from "vitest";
import { groupOverdue, overdueLabel } from "./overdue";

const t = (id: string, student_id: string, due_date: string) => ({ id, title: `Task ${id}`, due_date, student_id, name: `Student ${student_id}` });
describe("overdue, one row per student", () => {
  const r = groupOverdue([t("1", "a", "2026-11-28"), t("2", "b", "2026-11-20"), t("3", "a", "2026-11-10"), t("4", "a", "2026-12-01")], "2026-12-01");
  it("never repeats a name, and shows the longest", () => expect(r.map((s) => [s.studentId, s.longest, s.items.length])).toEqual([["a", 21, 2], ["b", 11, 1]]));
  it("orders each student's items by how late they are", () => expect(r[0]!.items.map((i) => i.days)).toEqual([21, 3]));
  it("due today is not overdue", () => expect(r[0]!.items.map((i) => i.id)).not.toContain("4"));
  it("says it properly", () => expect([overdueLabel(1), overdueLabel(11)]).toEqual(["1 day overdue", "11 days overdue"]));
});
