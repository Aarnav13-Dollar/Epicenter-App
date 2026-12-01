export interface GapInput {
  grade: number | null; major: string | null; career: string | null; countries: string[]; subjects: string[]; predicted: Record<string, number>; scores: Record<string, unknown>; activities: number; hobbies: number;
  achievements: number; testsDone: string[]; compassReleased: boolean; priorities: boolean;
}
export interface ProfileGap { id: string; label: string; why: string; href: string; /** Only the student can do it. */ student: boolean }
const TESTS: [string, string][] = [["interests", "Interests"], ["personality", "Working style"], ["reasoning", "Reasoning"], ["story", "Your story"]];
/** What is missing, what it holds back, and where to fix it. The percentage counts the same list. */
export function profileGaps(p: GapInput, base: string): { gaps: ProfileGap[]; percent: number } {
  const all: [boolean, ProfileGap][] = [
    [Boolean(p.major), { id: "major", label: "No intended major", why: "Universities and the plan are matched on it", href: `${base}?edit=profile`, student: false }],
    [p.countries.length > 0, { id: "countries", label: "No target countries", why: "Sets deadlines and which systems apply", href: `${base}?edit=profile`, student: false }],
    [Boolean(p.career), { id: "career", label: "No career interest", why: "Adds direction to the Compass", href: `${base}?edit=profile`, student: false }],
    [Boolean(p.grade), { id: "grade", label: "No grade", why: "The timeline depends on it", href: base, student: true }],
    [p.subjects.length > 0, { id: "subjects", label: "No IB subjects", why: "Needed for course requirements", href: base, student: true }],
    [Object.keys(p.predicted).length > 0, { id: "predicted", label: "No IB predicted grades", why: "Academic fit is provisional without them", href: `${base}#predicted`, student: false }],
    [Object.keys(p.scores).length > 0, { id: "scores", label: "No test scores", why: "SAT, ACT or PSAT, where they apply", href: base, student: true }],
    [p.activities > 0, { id: "activities", label: "No extracurriculars", why: "Every gap in the plan starts here", href: base, student: true }],
    [p.achievements > 0, { id: "achievements", label: "No achievements", why: "Awards change what the plan suggests", href: `${base}#achievements`, student: false }],
    [p.hobbies > 0, { id: "hobbies", label: "No interests or hobbies", why: "Helps the Compass read who they are", href: base, student: true }],
    ...TESTS.map(([k, l]): [boolean, ProfileGap] => [p.testsDone.includes(k), { id: `test-${k}`, label: `${l} not taken`, why: "Part of the Compass", href: `${base}/compass`, student: true }]),
    [p.testsDone.includes("university_life"), { id: "life", label: "No University & life answers", why: "City, teaching style and budget shape the matches", href: `${base}/compass`, student: true }],
    [p.compassReleased, { id: "compass", label: "Compass not released", why: "The student and the plan can't use it yet", href: `${base}/compass`, student: false }],
    [p.priorities, { id: "priorities", label: "No list priorities", why: "What matters most in a university", href: `${base}/shortlist`, student: true }],
  ];
  const gaps = all.filter(([ok]) => !ok).map(([, g]) => g);
  return { gaps, percent: Math.round(((all.length - gaps.length) / all.length) * 100) };
}
