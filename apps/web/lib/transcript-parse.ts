// Stage 16 item 3: reading grades from a transcript's text. Deterministic and
// pure: lines in, draft rows out. The PDF text itself comes from
// transcript-pdf.ts; Gemini is only a fallback for scans (actions/documents.ts).
// The result is always a draft that a person edits and confirms.

export type GradeLevel = "HL" | "SL" | "Core" | "Other";
export interface DraftRow { subject: string; level: GradeLevel | null; grade: string; term: string }
export interface TranscriptDraft { rows: DraftRow[]; yearLabel: string | null }

const LEVEL = String.raw`(?:HL|SL|Higher(?: Level)?|Standard(?: Level)?|Core)`;
// Grade tokens. Numbers (IB 1-7, percentages, fractions) are unambiguous; a
// capital letter is only a grade by position, because "Hindi B" and
// "English A" are subject names (Language A/B), not grades.
const NUMERIC_GRADE = /^(?:[1-7]|\d{1,3}(?:\.\d{1,2})?%|\d{1,3}\/\d{1,3})$/;
const LETTER_GRADE = /^(?:A\*|[A-F][+-]?)$/;
/** A bare A or B can end a subject name (Language A, Language B); B+, C or A* cannot. */
const SUBJECT_SUFFIX = /^[AB]$/;
const SUBJECT_CHARS = /^\(?[A-Za-z][A-Za-z0-9&:,.'’()\/\- ]{1,100}$/;
// A level column on either side of the name: "Physics HL", "Chemistry (SL)",
// "Biology Higher Level", and level-first "SL Chemistry", "Higher Level Economics".
const LEVEL_AFTER = new RegExp(String.raw`\s*\(?\b(${LEVEL})\b\)?\s*$`, "i");
const LEVEL_BEFORE = /^\(?(HL|SL|Higher Level|Standard Level)\)?[\s:\-–]+(?=[A-Za-z])/i;
const NOT_A_SUBJECT = /^(subject|course|name|student|total|average|overall|attendance|grade|level|term|semester|year|date|page|signature|principal|teacher|comments?|remarks?|rank|class|section|points?|gpa|cgpa|school|candidate|dob|quarter|sem|date of birth|ib total|diploma)\b/i;
const TERM_LINE = /\b(term\s*[1-4ivx]+|semester\s*[12]|sem\s*[12]|mid[-\s]?year|mid[-\s]?term|end[-\s]of[-\s]year|final|predicted|quarter\s*[1-4]|q[1-4])\b/i;
const YEAR = /\b(20\d\d)\s*[-–—\/]\s*(20)?(\d\d)\b/;

export function normaliseLevel(raw: string | null | undefined): GradeLevel | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (s === "hl" || s.startsWith("higher")) return "HL";
  if (s === "sl" || s.startsWith("standard")) return "SL";
  if (s === "core") return "Core";
  return null;
}

export function normaliseTerm(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  const m = s.match(/(term|semester|sem|quarter|q)\s*([1-4ivx]+)/i);
  if (m) {
    const n = { i: "1", ii: "2", iii: "3", iv: "4" }[m[2]!.toLowerCase()] ?? m[2]!;
    const word = /^q/i.test(m[1]!) ? "Quarter" : /^sem/i.test(m[1]!) ? "Semester" : "Term";
    return `${word} ${n}`;
  }
  if (/mid/i.test(s)) return "Mid-year";
  if (/predicted/i.test(s)) return "Predicted";
  return "Final";
}

/** "2025-26", "2025–2026", "2025/26" become "2025-26". The second year must follow the first. */
export function yearLabelFrom(text: string): string | null {
  const m = text.match(YEAR);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  if ((a + 1) % 100 !== b) return null;
  return `${a}-${String(b).padStart(2, "0")}`;
}

const cleanSubject = (s: string) => s.replace(/[\s:,\-–]+$/, "").replace(/\s+/g, " ").trim();
const cleanGrade = (g: string) => g.replace(/\s+/g, "").toUpperCase();

function gradeIsPlausible(g: string): boolean {
  const pct = g.match(/^(\d{1,3}(?:\.\d+)?)%$/);
  if (pct) return Number(pct[1]) <= 100;
  const frac = g.match(/^(\d{1,3})\/(\d{1,3})$/);
  if (frac) return Number(frac[2]) > 0 && Number(frac[1]) <= Number(frac[2]);
  return true;
}

/**
 * Find the grade on a line and split it from the rest. Reads from the right:
 * the grade is the last grade-like token, so "Hindi B HL 7" is Hindi B at 7 and
 * "Hindi B B+" is Hindi B at B+. A number beats a letter ("French B 6" is 6),
 * unless the letter could not end a subject name ("Chemistry B+ 78%" is B+).
 * Up to 40 characters of remarks may follow the grade.
 */
export function splitGrade(line: string): { body: string; grade: string } | null {
  const tokens = line.replace(/(\d)\s+%/g, "$1%").replace(/(\d)\s*\/\s*(\d)/g, "$1/$2").split(" ").filter(Boolean);
  let g = -1;
  for (let i = tokens.length - 1; i > 0; i--) if (NUMERIC_GRADE.test(tokens[i]!)) { g = i; break; }
  if (g > 0) {
    // Two grade columns ("Physics 6 7"): keep the first, as the row's own grade.
    while (g > 1 && NUMERIC_GRADE.test(tokens[g - 1]!)) g--;
    const prev = tokens[g - 1]!;
    if (g > 1 && LETTER_GRADE.test(prev) && !SUBJECT_SUFFIX.test(prev)) g--;
  } else {
    for (let i = tokens.length - 1; i > 0; i--) if (LETTER_GRADE.test(tokens[i]!)) { g = i; break; }
  }
  if (g < 1) return null;
  const rest = tokens.slice(g + 1).join(" ");
  if (rest.length > 40) return null;
  return { body: tokens.slice(0, g).join(" "), grade: tokens[g]! };
}

/** "SL Chemistry", "Chemistry (SL)", "Hindi B Higher Level" all become a name and a level. */
export function splitLevel(body: string): { name: string; level: GradeLevel | null } {
  let name = cleanSubject(body);
  let level: GradeLevel | null = null;
  const before = name.match(LEVEL_BEFORE);
  if (before) { level = normaliseLevel(before[1]); name = cleanSubject(name.slice(before[0].length)); }
  const after = name.match(LEVEL_AFTER);
  if (after && after.index! > 0) { level ??= normaliseLevel(after[1]); name = cleanSubject(name.slice(0, after.index)); }
  return { name, level };
}

/**
 * Parse text lines (one per visual line of the document) into draft rows.
 * A line naming a term ("Term 2", "Final") sets the term for rows below it;
 * the first school year found ("2025-26") is offered as the draft's year.
 */
export function parseTranscriptLines(lines: string[]): TranscriptDraft {
  let term = "Final";
  let yearLabel: string | null = null;
  const rows: DraftRow[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    yearLabel ??= yearLabelFrom(line);
    const parts = splitGrade(line);
    const { name, level } = parts && SUBJECT_CHARS.test(parts.body) ? splitLevel(parts.body) : { name: "", level: null };
    const isRow = !!name && !NOT_A_SUBJECT.test(parts!.body) && !NOT_A_SUBJECT.test(name) && /[A-Za-z]{3,}/.test(name) && !YEAR.test(name) && !TERM_LINE.test(name);
    if (!isRow) {
      const t = line.match(TERM_LINE);
      if (t && line.length <= 60) term = normaliseTerm(t[0]);
      continue;
    }
    const grade = cleanGrade(parts!.grade);
    if (name.length < 2 || !gradeIsPlausible(grade)) continue;
    const key = `${name.toLowerCase()}|${level ?? ""}|${term.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ subject: name.slice(0, 80), level, grade: grade.slice(0, 12), term });
    if (rows.length >= 80) break;
  }
  return { rows, yearLabel };
}

/** Validate rows from any source (the form, or Gemini) into the shape student_grades accepts. */
export function sanitiseRows(input: unknown): DraftRow[] {
  if (!Array.isArray(input)) return [];
  const out: DraftRow[] = [];
  for (const r of input.slice(0, 80)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const subject = typeof o.subject === "string" ? cleanSubject(o.subject).slice(0, 80) : "";
    const grade = typeof o.grade === "string" || typeof o.grade === "number" ? String(o.grade).trim().slice(0, 12) : "";
    if (!subject || !grade) continue;
    const lvl = typeof o.level === "string" ? (o.level === "Other" ? "Other" : normaliseLevel(o.level)) : null;
    const term = typeof o.term === "string" && o.term.trim() ? o.term.trim().slice(0, 40) : "Final";
    out.push({ subject, level: lvl, grade, term });
  }
  return out;
}

export const rowKey = (r: { subject: string; level: string | null; term: string }) => `${r.subject.trim().toLowerCase()}|${r.level ?? ""}|${r.term.trim().toLowerCase()}`;

export interface LmsGrade { subject: string; level: string | null; term: string; grade: string }
export interface Conflict { row: DraftRow; lms: LmsGrade }

/**
 * Split confirmed rows into those to write and those an LMS grade already covers.
 * LMS grades always win: a clashing row is never written, and is shown instead.
 */
export function splitLmsConflicts(rows: DraftRow[], lms: LmsGrade[]): { write: DraftRow[]; conflicts: Conflict[] } {
  const byKey = new Map(lms.map((g) => [rowKey(g), g]));
  const write: DraftRow[] = [];
  const conflicts: Conflict[] = [];
  for (const r of rows) {
    const hit = byKey.get(rowKey(r));
    if (hit) conflicts.push({ row: r, lms: hit });
    else write.push(r);
  }
  return { write, conflicts };
}
