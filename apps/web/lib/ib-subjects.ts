// Stage 11 Prompt 11.6: the real IB Diploma Programme subject groups, sourced
// from the actual official IB DP subject list — not invented. Group 2's
// language options are a representative set of commonly-offered IB languages
// (the IB itself supports many more; this covers what a real pilot cohort is
// realistically taking). "Environmental Systems and Societies" is a genuinely
// interdisciplinary Group 3/4 subject in the real IB DP — listed once, under
// Sciences, to avoid a duplicate entry across two groups in this selector.
export type IbGroup = { name: string; subjects: string[] };

export const IB_SUBJECT_GROUPS: IbGroup[] = [
  {
    name: "Studies in Language and Literature",
    subjects: [
      "Language A: Literature",
      "Language A: Language and Literature",
      "Literature and Performance",
    ],
  },
  {
    name: "Language Acquisition",
    subjects: [
      "English B",
      "French B",
      "Spanish B",
      "German B",
      "Mandarin B",
      "French ab initio",
      "Spanish ab initio",
      "Mandarin ab initio",
    ],
  },
  {
    name: "Individuals and Societies",
    subjects: [
      "Business Management",
      "Economics",
      "Geography",
      "History",
      "Psychology",
      "Global Politics",
      "Philosophy",
      "Social and Cultural Anthropology",
    ],
  },
  {
    name: "Sciences",
    subjects: [
      "Biology",
      "Chemistry",
      "Physics",
      "Computer Science",
      "Design Technology",
      "Environmental Systems and Societies",
      "Sports, Exercise and Health Science",
    ],
  },
  {
    name: "Mathematics",
    subjects: [
      "Mathematics: Analysis and Approaches",
      "Mathematics: Applications and Interpretation",
    ],
  },
  {
    name: "The Arts",
    subjects: ["Visual Arts", "Music", "Theatre", "Film", "Dance"],
  },
];

export type IbLevel = "HL" | "SL";

// "Biology HL" -> { subject: "Biology", level: "HL" }. Matches the storage
// format already in use across seeded data (`["Biology HL", "Mathematics HL", ...]`).
export function parseSubjectString(
  s: string,
): { subject: string; level: IbLevel } | null {
  const m = s.match(/^(.*)\s(HL|SL)$/);
  if (!m) return null;
  return { subject: m[1]!, level: m[2] as IbLevel };
}
