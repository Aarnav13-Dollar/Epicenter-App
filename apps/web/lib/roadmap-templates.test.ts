import { describe, expect, it } from "vitest";
import { assignError, canUndo, classOf, filterPool, findOverlaps, itemKey, normTitle, parseContent, roadmapToTemplate, taskCount, type TemplateContent } from "./roadmap-templates";

const content: TemplateContent = { milestones: [
  { title: "Getting started", tasks: [
    { title: "Book a first meeting with your counsellor", category: "other", offset_days: 7, description: null },
    { title: "Write down your target countries", category: "other", offset_days: null, description: null },
  ] },
  { title: "Testing", tasks: [{ title: "Register for the SAT", category: "testing", offset_days: 30, description: "Pick a date" }] },
] };

describe("parseContent", () => {
  it("accepts a valid template and cleans it", () => {
    const r = parseContent({ milestones: [{ title: "  Ab  ", tasks: [{ title: " Task one ", category: "nonsense", offset_days: "3", description: "" }] }] });
    expect(r).toEqual({ ok: true, content: { milestones: [{ title: "Ab", tasks: [{ title: "Task one", category: "other", offset_days: 3, description: null }] }] } });
  });
  it("rejects empty milestones, unnamed tasks and bad days", () => {
    expect(parseContent({ milestones: [] }).ok).toBe(false);
    expect(parseContent({ milestones: [{ title: "Mile", tasks: [] }] })).toEqual({ ok: false, error: "Add at least one task." });
    expect(parseContent({ milestones: [{ title: "Mile", tasks: [{ title: "", category: "other" }] }] })).toEqual({ ok: false, error: "Every task needs a name." });
    expect(parseContent({ milestones: [{ title: "Mile", tasks: [{ title: "Okay", offset_days: -1 }] }] }).ok).toBe(false);
    expect(parseContent({ milestones: [{ title: "Mile", tasks: [{ title: "Okay", offset_days: 2.5 }] }] }).ok).toBe(false);
    expect(parseContent(null).ok).toBe(false);
  });
  it("treats a blank day as no due date", () => {
    const r = parseContent({ milestones: [{ title: "Mile", tasks: [{ title: "Okay", offset_days: "" }] }] });
    expect(r.ok && r.content.milestones[0]!.tasks[0]!.offset_days).toBeNull();
  });
});

describe("findOverlaps (same normalised title, and same milestone or same category)", () => {
  it("matches a task in the same milestone regardless of case and punctuation", () => {
    expect(findOverlaps(content, [{ title: "book a first meeting with your counsellor!", category: "essay", milestone: "getting  started" }])).toEqual([{ key: "1:1", title: "Book a first meeting with your counsellor" }]);
  });
  it("matches by category when the milestone differs", () => {
    expect(findOverlaps(content, [{ title: "Register for the SAT", category: "testing", milestone: "Junior year" }])).toEqual([{ key: "2:1", title: "Register for the SAT" }]);
  });
  it("does not match the same title in a different milestone and category", () => {
    expect(findOverlaps(content, [{ title: "Register for the SAT", category: "other", milestone: "Junior year" }])).toEqual([]);
  });
  it("does not match a different title", () => {
    expect(findOverlaps(content, [{ title: "Register for the ACT", category: "testing", milestone: "Testing" }])).toEqual([]);
  });
});

describe("roadmapToTemplate", () => {
  it("turns dates into days from today, keeps no-date tasks and loose tasks, and drops empty milestones", () => {
    const c = roadmapToTemplate(
      [{ id: "m1", title: "Summer" }, { id: "m2", title: "Empty" }],
      [
        { title: "Read a book", category: "academic", due_date: "2026-12-26", milestone_id: "m1", description: "Any book" },
        { title: "Past task", category: "bogus", due_date: "2026-11-01", milestone_id: "m1" },
        { title: "No date", category: "ec", due_date: null, milestone_id: null },
      ], "2026-12-16");
    expect(c).toEqual({ milestones: [
      { title: "Summer", tasks: [{ title: "Read a book", category: "academic", offset_days: 10, description: "Any book" }, { title: "Past task", category: "other", offset_days: 0, description: null }] },
      { title: "Other tasks", tasks: [{ title: "No date", category: "ec", offset_days: null, description: null }] },
    ] });
    expect(taskCount(c)).toBe(3);
  });
});

describe("pool and class", () => {
  it("derives the graduating class from the current school year's end", () => {
    expect(classOf(12, "2027-06-30")).toBe(2027);
    expect(classOf(11, "2027-06-30")).toBe(2028);
    expect(classOf(null, "2027-06-30")).toBeNull();
  });
  const pool = [
    { id: "a", name: "Amara", grade: 11, section: "A", classYear: 2028 },
    { id: "b", name: "Bilal", grade: 11, section: "B", classYear: 2028 },
    { id: "c", name: "Chen", grade: 12, section: "A", classYear: 2027 },
  ];
  it("filters by grade, section, class and name", () => {
    expect(filterPool(pool, { grade: 11 }).map((s) => s.id)).toEqual(["a", "b"]);
    expect(filterPool(pool, { section: "a" }).map((s) => s.id)).toEqual(["a", "c"]);
    expect(filterPool(pool, { classYear: 2027 }).map((s) => s.id)).toEqual(["c"]);
    expect(filterPool(pool, { grade: 11, section: "B", q: "bil" }).map((s) => s.id)).toEqual(["b"]);
    expect(filterPool(pool, {}).length).toBe(3);
  });
});

describe("helpers", () => {
  it("undo is open for 24 hours and once", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(canUndo("2026-12-15T12:30:00Z", null, now)).toBe(true);
    expect(canUndo("2026-12-15T11:59:00Z", null, now)).toBe(false);
    expect(canUndo("2026-12-16T11:00:00Z", "2026-12-16T11:30:00Z", now)).toBe(false);
  });
  it("keys and titles", () => {
    expect(itemKey(0, 2)).toBe("1:3");
    expect(normTitle("  Hello,  World! ")).toBe("hello world");
  });
  it("words database errors for a counsellor", () => {
    expect(assignError("Some of these students are not on your caseload")).toMatch(/aren't on your caseload/);
    expect(assignError("new row violates row-level security policy")).toMatch(/caseload/);
    expect(assignError("It is more than 24 hours since this was assigned")).toMatch(/24 hours/);
    expect(assignError(undefined)).toMatch(/Nothing was changed/);
  });
});
