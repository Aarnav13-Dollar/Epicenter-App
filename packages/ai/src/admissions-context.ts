// What UCAS and Common App look for. General knowledge, kept in this one module.
// TODO(Baby): replace with Admissions Knowledge Base
// Nothing here is a verified fact about a university: no scores, rates or dates
// beyond the fixed UCAS and Common App rhythm already used by studentStage().
export type AdmissionsSystem = "ucas" | "common_app" | "other";
export const systemsFor = (countries: string[]): AdmissionsSystem[] => { const out: AdmissionsSystem[] = []; if (countries.some((c) => /kingdom/i.test(c))) out.push("ucas"); if (countries.some((c) => /states/i.test(c))) out.push("common_app"); if (countries.some((c) => !/kingdom|states/i.test(c)) || !countries.length) out.push("other"); return out; };
export const SYSTEM_NAME: Record<AdmissionsSystem, string> = { ucas: "UCAS", common_app: "Common App", other: "Other systems" };
export const ADMISSIONS_CONTEXT: Record<AdmissionsSystem, string> = {
  ucas: "UCAS: up to five courses, usually in one subject. The personal statement is mostly academic: why this subject, what the student has done beyond the syllabus (super-curriculars such as reading, lectures, essays, projects) and what they learned. Some courses need an admissions test or interview. A teacher reference and predicted grades go with it. Activities matter when they connect to the subject.",
  common_app: "Common App: one personal essay shared by all colleges, supplements for each, an activities list of up to ten in order of importance with impact and commitment, honours, two teacher recommendations and a counsellor report. Colleges read for depth, initiative, contribution and character across the whole profile. Early rounds fall around November, regular decision around January. SAT or ACT policy varies by college.",
  other: "Other systems: requirements vary by country and university, so each university's own page is the source.",
};
export interface RoadmapStep { id: string; system: AdmissionsSystem | "any"; minGrade: number; title: string; category: "academic" | "ec" | "essay" | "testing" | "documents_admin"; why: string }
/** Steps that belong to a system. All are things the STUDENT does. */
export const SYSTEM_STEPS: RoadmapStep[] = [
  { id: "ucas-evidence", system: "ucas", minGrade: 11, title: "List what you have read, watched, built or done beyond the syllabus, and what each one taught you", category: "essay", why: "A UCAS statement is built on academic evidence beyond the syllabus" },
  { id: "ucas-statement", system: "ucas", minGrade: 11, title: "Write your own first draft of your UCAS personal statement", category: "essay", why: "A first draft before Grade 12 leaves time for feedback" },
  { id: "ucas-courses", system: "ucas", minGrade: 11, title: "Compare course pages and choose up to eight possible UCAS courses", category: "academic", why: "UCAS allows five choices, so a longer list comes first" },
  { id: "ucas-tests", system: "ucas", minGrade: 11, title: "Check which of your courses need an admissions test, and note the registration dates", category: "testing", why: "Some UCAS courses require a test that is booked before applying" },
  { id: "ca-activities", system: "common_app", minGrade: 11, title: "Draft your Common App activities list in order of importance", category: "documents_admin", why: "Common App asks for up to ten activities, most important first" },
  { id: "ca-essay", system: "common_app", minGrade: 11, title: "Choose a Common App essay topic and write your own first draft", category: "essay", why: "The Common App essay goes to every college on the list" },
  { id: "ca-testing", system: "common_app", minGrade: 11, title: "Decide on the SAT or ACT and book a date", category: "testing", why: "Testing policy varies by college, and scores take time" },
  { id: "ca-recs", system: "common_app", minGrade: 11, title: "Ask two teachers whether they would write your recommendation", category: "documents_admin", why: "Common App colleges usually ask for two teacher recommendations" },
  { id: "any-pages", system: "other", minGrade: 11, title: "Read the official admissions page of each university outside the UK and US", category: "academic", why: "Requirements differ by country" },
];
