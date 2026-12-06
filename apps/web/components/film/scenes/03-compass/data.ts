// Fixed demo data for 03-compass: Aniruddh's real Compass, read off
// film-out/reference/student-compass-phone.png (Interest scores, Reasoning scores, Who you are).
export const INTERESTS: [string, number][] = [["Hands-on", 5], ["Investigating", 9], ["Creating", 3], ["Helping", 8], ["Leading", 2], ["Organising", 3]];
export const INTEREST_MAX = 10;
export const REASONING: [string, number, number][] = [["Verbal", 3, 4], ["Number and letter", 4, 4], ["Patterns", 4, 4], ["3D rotation", 2, 4]];
// "told" sentences carry the app's yellow marker (what he said); "suggest" ones are plain.
export type Sentence = { kind: "told" | "suggest"; text: string };
export const WHO: Sentence[] = [
  { kind: "suggest", text: "Your answers suggest you are most yourself when you are working out why things are the way they are and helping people learn and get on." },
  { kind: "told", text: "When we asked what you lose track of time doing, you told us: \"Working out why prices change\"." },
  { kind: "told", text: "Asked for a problem you would love to solve, you told us: \"Why some neighbourhoods in Bangalore get buses every ten minutes and others wait an hour\"." },
];
export const THRIVE: Sentence[] = [
  { kind: "told", text: "You told us you want to live in a big city, want a large university with lots going on and would like a mild climate with seasons." },
];
