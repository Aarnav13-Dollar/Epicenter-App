// Fixed demo data for dd-15-parent: the demo parent's dashboard for Aniruddh, read off
// film-out/demo-day/reference/15-1-dashboard … 15-5-assessment-scores.png (7 Dec 2026). The four items
// are the Stage 15 dashboard's four: Who Aniruddh is, Latest notes from the counsellor, Upcoming
// meetings, Assessment scores. Scores are the same values as 03-compass (Aniruddh's real Compass).
import type { AttemptResult } from "@/lib/attempt-review";

export const CHILD = { grade: "Grade 11", name: "Aniruddh Kulkarni", first: "Aniruddh" };
export const FACTS: [string, string][] = [["Intended major", "Economics"], ["IB predicted total", "38 of 45"], ["Next meeting", "None booked"]];
export const WHO = "Aniruddh's answers suggest they are most themself when they are working out why things are the way they are and helping people learn and get on. Aniruddh told us they want to live in a big city, want a large university with lots going on and would like a mild climate with seasons. Aniruddh also told us they want lots of clubs and societies and want internships in their field while they study. Aniruddh told us they are aiming for Economics.";
export const NOTES: [string, string][] = [
  ["30 Nov 2026", "Aniruddh has made a thoughtful start. He has an exploratory list, can explain clearly why he wants to study Economics, and plans to sit the SAT in March. Over the December break, the most useful thing at home is time for his reading and one essay."],
  ["30 Nov 2026", "We will meet again in January to look at Term 1 results together. Nothing needs deciding about universities before then."],
];
const s = (raw: number, max: number) => ({ raw, max, items: max });
export const SCORES: Pick<AttemptResult, "assessment_key" | "scores">[] = [
  { assessment_key: "interests", scores: { R: s(5, 10), I: s(9, 10), A: s(3, 10), S: s(8, 10), E: s(2, 10), C: s(3, 10) } },
  { assessment_key: "reasoning", scores: { verbal: s(3, 4), numerical: s(4, 4), matrix: s(4, 4), spatial: s(2, 4) } },
];
/** The four tiles of the title, in the dashboard's order. */
export const FOUR = ["Who Aniruddh is", "Latest notes from the counsellor", "Upcoming meetings", "Assessment scores"] as const;
