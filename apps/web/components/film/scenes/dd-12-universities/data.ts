// Fixed demo data for dd-12-universities: Aniruddh's real "Find my best matches" run and UCL's
// "Why this fits you", read off the live app (film-out/demo-day/reference/12-*.png and a read-only
// look at /student/universities as the demo student, 7 Dec 2026). Nothing is invented: the card
// lines are the app's own AI-generated lines (shown with the app's AI-generated badge), the reasons
// are the rules-written reasons the app lists under the fit ring.
export const EMAIL = "aniruddh.kulkarni@indusdemo.test";

export const BASED_ON: [string, string][] = [
  ["your Compass", " (you're energised by investigating and helping people), "],
  ["your University & life answers", " (you want to live in a big city and learn best in small classes and discussion), "],
  ["your profile", " (you want to study Economics), "],
  ["IB Economics HL predicted 6 and Environmental Systems and Societies SL predicted 6", " (total 38), "],
  ["3 activities", " (including Bangalore Youth Model UN), "],
  ["2 achievements", " (including Best Delegate, Bangalore Youth Model UN), "],
  ["4 meeting notes", " (mentioning Economics and English and the humanities)."],
];

const NV = "Not yet verified";
export const NOT_VERIFIED = NV;
export type Uni = { rank?: string; name: string; place: string; band: "reach" | "target"; fit: number; stats: [string, string, string]; line: string };
export const UNIS: Uni[] = [
  { rank: "=40", name: "The University of Manchester", place: "Manchester, United Kingdom", band: "target", fit: 87, stats: [NV, "46,000", NV], line: "This large United Kingdom city university offers Economics in a mild climate." },
  { rank: "35", name: "University of Edinburgh", place: "Edinburgh, United Kingdom", band: "target", fit: 85, stats: [NV, NV, NV], line: "This United Kingdom city university offers Economics and politics courses." },
  { rank: "37", name: "King's College London", place: "London, United Kingdom", band: "target", fit: 82, stats: [NV, NV, NV], line: "This United Kingdom city university offers Economics and engineering courses." },
  { name: "London School of Economics and Political Science", place: "London, United Kingdom", band: "reach", fit: 78, stats: [NV, "11,887", "£41,900"], line: "This United Kingdom city university offers Economics in a mild climate." },
  { rank: "=68", name: "The University of Warwick", place: "Coventry, United Kingdom", band: "target", fit: 76, stats: [NV, "28,500", "£37,310"], line: "This large United Kingdom university offers Economics and mathematics." },
  { rank: "=115", name: "University of St Andrews", place: "St Andrews, United Kingdom", band: "target", fit: 76, stats: [NV, "10,356", NV], line: "This United Kingdom university offers Economics and politics in a mild climate." },
  { rank: "6", name: "University of Cambridge", place: "Cambridge, United Kingdom", band: "reach", fit: 74, stats: [NV, "24,927", NV], line: "This United Kingdom city university offers Economics and mathematics." },
  { rank: "=8", name: "UCL", place: "London, United Kingdom", band: "reach", fit: 74, stats: [NV, "55,079", "£40,800"], line: "This large United Kingdom city university offers Economics in a mild climate." },
];
export const UCL_INDEX = 7;

export const UCL = {
  name: "UCL",
  meta: ["London, United Kingdom", "Public", "QS #=8"] as const,
  tabs: ["Overview", "Admissions", "Costs", "Student body", "Programs"] as const,
  summary: "UCL is a public university in London, United Kingdom, dating from 1826.",
  fit: 74,
  paragraph: "UCL is located in the United Kingdom and teaches Economics, which connects with the student achievements and meeting notes. It features a mild climate in a big city with business and technology courses. However, tuition is in the higher range and is above the stated budget.",
  glance: [["Location", "London, United Kingdom"], ["Enrolment", "55,079"], ["Founded", "1826"], ["Typical IB", "39 (Economics)"]] as [string, string][],
  rankings: [["QS World University Rankings", "2027", "#=8"], ["Times Higher Education", "2027", "#=17"]] as [string, string, string][],
};

/** The reasons, in the app's order. `mark` = which VO word underlines it (grades, interests, goals, context). */
export type Mark = "grades" | "interests" | "goals" | "context";
export const REASONS: { text: string; mark?: Mark }[] = [
  { text: "Predicted IB 38 against a published typical requirement of 39 for Economics", mark: "grades" },
  { text: "Offers Economics" },
  { text: "Predicted 6 in Economics HL, the subject closest to the course", mark: "grades" },
  { text: "In a preferred country: United Kingdom", mark: "goals" },
  { text: "Tuition is in the higher range, and funding matters", mark: "context" },
  { text: "In a city, and the answers asked for a big city" },
  { text: "In the UK, as asked for in University and life" },
  { text: "Large, with 55,079 students" },
  { text: "A mild climate, as asked for" },
  { text: "UK degrees go deep in one subject, as asked for" },
  { text: "Tuition is above the stated budget" },
  { text: "A city university with business or technology courses, which suits someone who wants to start something", mark: "interests" },
  { text: "Teaches Economics, which your achievements connect with" },
  { text: "Teaches Economics, which the meeting notes mention" },
];
