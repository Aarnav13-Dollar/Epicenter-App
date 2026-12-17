import PDFDocument from "pdfkit";
import { describe, expect, it } from "vitest";
import { parseTranscriptLines, sanitiseRows, splitGrade, splitLevel, splitLmsConflicts, yearLabelFrom } from "./transcript-parse";
import { pdfLines } from "./transcript-pdf";

/** A small report card, generated here so the fixture is plain to read. */
export function reportCardPdf(): Promise<Uint8Array> {
  const doc = new PDFDocument({ size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((r) => doc.on("end", () => r()));
  doc.fontSize(16).text("Indus International School: Report Card", 50, 50);
  doc.fontSize(11).text("Student: Test Student     Academic Year 2025-26", 50, 80);
  doc.text("Term 2", 50, 110);
  const rows = [["Subject", "Level", "Grade"], ["Mathematics: Analysis and Approaches", "HL", "6"], ["English A: Language and Literature", "SL", "5"], ["Physics", "HL", "7"], ["Economics", "SL", "5"], ["Theory of Knowledge", "Core", "B"]];
  rows.forEach((r, i) => { doc.text(r[0]!, 50, 140 + i * 20); doc.text(r[1]!, 330, 140 + i * 20); doc.text(r[2]!, 420, 140 + i * 20); });
  doc.text("Attendance 96%", 50, 300);
  doc.end();
  return done.then(() => new Uint8Array(Buffer.concat(chunks)));
}

describe("transcript parsing (deterministic, no AI)", () => {
  it("reads subject, level, grade, term and year from a generated PDF", async () => {
    const lines = await pdfLines(await reportCardPdf());
    const d = parseTranscriptLines(lines);
    expect(d.yearLabel).toBe("2025-26");
    expect(d.rows).toEqual([
      { subject: "Mathematics: Analysis and Approaches", level: "HL", grade: "6", term: "Term 2" },
      { subject: "English A: Language and Literature", level: "SL", grade: "5", term: "Term 2" },
      { subject: "Physics", level: "HL", grade: "7", term: "Term 2" },
      { subject: "Economics", level: "SL", grade: "5", term: "Term 2" },
      { subject: "Theory of Knowledge", level: "Core", grade: "B", term: "Term 2" },
    ]);
  });

  it("handles levels inside the subject, percentages and term headers", () => {
    const d = parseTranscriptLines(["Semester 1", "Chemistry (SL) B+", "History HL 87%", "Final", "Biology Higher Level 6", "Total 18", "Grade 11"]);
    expect(d.rows).toEqual([
      { subject: "Chemistry", level: "SL", grade: "B+", term: "Semester 1" },
      { subject: "History", level: "HL", grade: "87%", term: "Semester 1" },
      { subject: "Biology", level: "HL", grade: "6", term: "Final" },
    ]);
  });

  it("returns nothing for text with no grades (a scan's empty text layer)", () => {
    expect(parseTranscriptLines([]).rows).toEqual([]);
    expect(parseTranscriptLines(["Dear parent,", "Please find attached."]).rows).toEqual([]);
  });

  it("year labels must be consecutive years", () => {
    expect(yearLabelFrom("2025–2026")).toBe("2025-26");
    expect(yearLabelFrom("2025/26")).toBe("2025-26");
    expect(yearLabelFrom("2025-28")).toBeNull();
  });

  it("sanitises rows from the form or the model", () => {
    expect(sanitiseRows([{ subject: " Physics ", level: "higher level", grade: 7 }, { subject: "", grade: "5" }, "x"])).toEqual([{ subject: "Physics", level: "HL", grade: "7", term: "Final" }]);
  });

  it("LMS grades win: a clashing row is held back and reported", () => {
    const rows = [{ subject: "Physics", level: "HL" as const, grade: "6", term: "Term 2" }, { subject: "Economics", level: "SL" as const, grade: "5", term: "Term 2" }];
    const { write, conflicts } = splitLmsConflicts(rows, [{ subject: "physics", level: "HL", term: "term 2", grade: "7" }]);
    expect(write.map((r) => r.subject)).toEqual(["Economics"]);
    expect(conflicts).toEqual([{ row: rows[0], lms: { subject: "physics", level: "HL", term: "term 2", grade: "7" } }]);
  });

  it("keeps Language A, Language B and ab initio as part of the subject name", () => {
    const d = parseTranscriptLines([
      "Quarter 3",
      "German B SL 4",
      "Korean B (HL) 5",
      "Italian B Higher Level 6",
      "Mandarin ab initio HL 6",
      "Arabic A: Literature SL 5",
      "Spanish B 3",
    ]);
    expect(d.rows).toEqual([
      { subject: "German B", level: "SL", grade: "4", term: "Quarter 3" },
      { subject: "Korean B", level: "HL", grade: "5", term: "Quarter 3" },
      { subject: "Italian B", level: "HL", grade: "6", term: "Quarter 3" },
      { subject: "Mandarin ab initio", level: "HL", grade: "6", term: "Quarter 3" },
      { subject: "Arabic A: Literature", level: "SL", grade: "5", term: "Quarter 3" },
      { subject: "Spanish B", level: null, grade: "3", term: "Quarter 3" },
    ]);
  });

  it("a letter grade is the last grade-like token, so letter rows and Language B rows mix", () => {
    const d = parseTranscriptLines([
      "Computer Science C+",
      "Philosophy A-",
      "Music (SL) B",
      "German B B+",
      "Japanese ab initio SL A-",
      "Portuguese B HL A*",
      "Swedish B HL 6",
    ]);
    expect(d.rows.map((r) => [r.subject, r.level, r.grade])).toEqual([
      ["Computer Science", null, "C+"],
      ["Philosophy", null, "A-"],
      ["Music", "SL", "B"],
      ["German B", null, "B+"],
      ["Japanese ab initio", "SL", "A-"],
      ["Portuguese B", "HL", "A*"],
      ["Swedish B", "HL", "6"],
    ]);
  });

  it("reads level-first rows in short and long form", () => {
    const d = parseTranscriptLines([
      "Mid-year",
      "HL Computer Science 6",
      "SL Environmental Systems and Societies 5",
      "Standard Level Film 4",
      "Higher Level Philosophy 7",
      "(HL) Theatre 5",
      "SL Russian B 6",
      "SL Latin ab initio B+",
    ]);
    expect(d.rows).toEqual([
      { subject: "Computer Science", level: "HL", grade: "6", term: "Mid-year" },
      { subject: "Environmental Systems and Societies", level: "SL", grade: "5", term: "Mid-year" },
      { subject: "Film", level: "SL", grade: "4", term: "Mid-year" },
      { subject: "Philosophy", level: "HL", grade: "7", term: "Mid-year" },
      { subject: "Theatre", level: "HL", grade: "5", term: "Mid-year" },
      { subject: "Russian B", level: "SL", grade: "6", term: "Mid-year" },
      { subject: "Latin ab initio", level: "SL", grade: "B+", term: "Mid-year" },
    ]);
  });

  it("splits the grade from the right, with remarks and second columns", () => {
    expect(splitGrade("Sports Science SL 6 Consistent effort")).toEqual({ body: "Sports Science SL", grade: "6" });
    expect(splitGrade("Astronomy HL 5 6")).toEqual({ body: "Astronomy HL", grade: "5" });
    expect(splitGrade("Statistics B+ 78 %")).toEqual({ body: "Statistics", grade: "B+" });
    expect(splitGrade("Swahili B 42 / 50")).toEqual({ body: "Swahili B", grade: "42/50" });
    expect(splitGrade("Nothing to grade here")).toBeNull();
    expect(splitLevel("Higher Level Marine Science")).toEqual({ name: "Marine Science", level: "HL" });
    expect(splitLevel("Higher Mathematics")).toEqual({ name: "Higher Mathematics", level: null });
  });

  it("level words alone, term lines and comment lines are not rows", () => {
    const d = parseTranscriptLines(["Sem 2", "HL 6", "Remarks: A steady improvement.", "Level SL 5", "Astronomy SL 6"]);
    expect(d.rows).toEqual([{ subject: "Astronomy", level: "SL", grade: "6", term: "Semester 2" }]);
  });
});

