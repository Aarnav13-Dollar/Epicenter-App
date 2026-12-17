// Course matching shared by the fit engine and the funding rules (Stage 17: split out
// of score-university-fit.ts so funding.ts can use it without an import cycle).

// Major families, so "Biochemistry" matches "Biological Sciences" and so on.
const FAMILIES: string[][] = [
  ["economics", "econometrics", "baecon"],
  ["politic", "government", "international relations", "public policy"],
  ["computer science", "computing", "software", "informatics"],
  ["biochemistry", "biology", "biological", "molecular", "natural sciences"],
  ["chemistry", "natural sciences"],
  ["physics", "natural sciences"],
  ["mathematics", "mathematical", "statistics"],
  ["business", "management", "commerce", "finance"],
  ["psycholog"],
  ["engineering"],
  ["law", "llb"],
  ["history"],
  ["english", "literature"],
  ["philosophy"],
  ["architect"],
  ["media", "film"],
];

/** 1 = named match, 0.7 = same family, 0 = listed but absent, null = unverified. */
export function courseMatch(majors: string[], courses: string[]): number | null {
  if (!courses.length || !majors.length) return null;
  const list = courses.map((c) => c.toLowerCase());
  let best = 0;
  for (const major of majors) {
    const m = major.toLowerCase().trim();
    if (!m) continue;
    if (list.some((c) => c.includes(m))) return 1;
    const family = FAMILIES.filter((f) => f.some((k) => m.includes(k))).flat();
    if (family.some((k) => list.some((c) => c.includes(k)))) best = 0.7;
  }
  return best;
}
