// Fixed demo data for 09-approve. The panel is the roadmap generator's draft (RoadmapDraftPanel),
// whose look is film-out/reference/counsellor-roadmap-draft-*.png and -approve-dialog-desktop.png
// (captured on the test student). For Aniruddh, the draft holds three tasks that really are on his
// roadmap (student-roadmap-phone.png), asked for with the generator's own "Plan the next 3 months"
// prompt. Built from rules (no model wording), as the app labels it. The "why" lines are
// illustrative, written from his seeded meeting notes: no rules output exists for this draft.
export const FIRST = "Aniruddh";
export const REQUEST = "Plan the next 3 months";
export const WINDOW = { label: "The next three months", from: "6 Dec 2026", to: "6 Mar 2027" };
export const MILESTONE = "The next three months";
export const TASKS = [
  { title: "Collect Term 1 report to set a predicted-grade baseline", due: "18/12/2026", dueShort: "Due 18 Dec", why: "Predicted grades are the starting point for every university conversation" },
  { title: "Register for the March 2027 SAT", due: "15/01/2027", dueShort: "Due 15 Jan", why: "Agreed in the 30 November meeting: the March sitting, not December" },
  { title: "Research three summer programmes in economics or public policy", due: "30/01/2027", dueShort: "Due 30 Jan", why: "Super-curriculars are a gap, and most summer deadlines close in spring" },
];
