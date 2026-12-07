// Fixed demo data for dd-10-profile-notes. Source: the Step 0 captures 10-1-grid, 10-2/3-overview,
// 10-5/6-notes (the demo counsellor's view of Aniruddh Kulkarni, 7 Dec 2026), i.e. the demo seed.
export const STUDENTS = [
  { name: "Aniruddh Kulkarni", sub: "Grade 11 · Economics" },
  { name: "Dhruv Nambiar", sub: "Grade 12 · Computer Science" },
  { name: "Saanvi Krishnamurthy", sub: "Grade 12 · Biochemistry" },
];
export const TABS = ["Overview", "Meeting Notes", "Compass", "Plan", "Roadmap", "Universities", "Shortlist", "Applications", "Documents", "Family"];

export const PREFERENCES = [["Intended major", "Economics"], ["Career interest", "Public policy / economic research"], ["Preferred countries", "United Kingdom, United States, Singapore"]] as const;
export const EXTRACURRICULARS = [["Bangalore Youth Model UN", "Delegate · 2 yrs"], ["Varsity basketball", "Shooting guard · 2 yrs"], ["Weekend maths tutoring at a Whitefield government school (CAS)", "Volunteer tutor · 1 yr"]] as const;
export const SCORES = ["PSAT: 1380", "IB Predicted: 38"];
export const SUBJECTS = "Language A: Language and Literature SL, French ab initio SL, Economics HL, History HL, Mathematics: Analysis and Approaches HL, Environmental Systems and Societies SL";
export const GRADES = [["Language A: Language and Literature SL", 6], ["French ab initio SL", 6], ["Economics HL", 6], ["History HL", 6], ["Mathematics: Analysis and Approaches HL", 6], ["Environmental Systems and Societies SL", 6]] as const;
export const ACHIEVEMENTS = [["Best Delegate, Bangalore Youth Model UN", "National · 22 Aug 2026", "Awarded for a resolution on urban transport."], ["School Economics essay prize", "School · 14 Mar 2026", "On vegetable prices across three markets."]] as const;

// The existing notes (shared/family ones only; the counsellor-only note stays out of the shot).
export const NOTES = [
  { date: "30 Nov 2026", vis: "Family", text: "Aniruddh has made a thoughtful start. He has an exploratory list, can explain clearly why he wants to study Economics, and plans to sit the SAT in March. Over the December break, the most useful thing at home is time for his reading and one essay." },
  { date: "30 Nov 2026", vis: "Family", text: "We will meet again in January to look at Term 1 results together. Nothing needs deciding about universities before then." },
  { date: "10 Nov 2026", vis: "Shared", text: "Went through the exploratory list. LSE is a reach on current evidence and he knows it, which is fine to keep as a stretch. Warwick looks like the realistic target and the course structure suits him." },
];

// ILLUSTRATIVE (film only, no Gemini call). The rough note is typed on camera; the clean-up result
// is fixed text in cleanUpNote()'s meeting format (packages/ai/src/clean-up-note.ts: same facts,
// tidied, short bullets), written from Aniruddh's seeded notes (EE agreed, LSE/UCL, SAT in March).
export const ROUGH = "EE ok, LSE + UCL, SAT march";
export const CLEANED = [
  "Met Aniruddh.",
  "- His Extended Essay topic is agreed.",
  "- LSE and UCL stay on his list.",
  "- SAT in March.",
];
export const SAVED_DATE = "7 Dec 2026";
