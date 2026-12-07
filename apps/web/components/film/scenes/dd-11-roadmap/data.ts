// Fixed demo data for dd-11-roadmap: Aniruddh Kulkarni's real "Grade 11 — Getting Started" milestone
// (demo seed; film-out/reference/student-roadmap-desktop.png and counsellor-roadmap-*.png). The
// tick-then-confirm states and their look come from the Step 0 test-account captures
// film-out/demo-day/reference/11-*.png (Mark done dialog, Waiting for counsellor review, Confirm,
// Complete). Shown on Aniruddh's task, not the test student's clutter.
export type Status = "complete" | "in_progress" | "not_started";
export const MILESTONE = "Grade 11 — Getting Started";
export const TASKS: { title: string; due: string; status: Status }[] = [
  { title: "Finish your Epicenter profile and onboarding", due: "Due 25 Sept", status: "complete" },
  { title: "Build a first exploratory list of 6-8 universities", due: "Due 21 Nov", status: "complete" },
  { title: "Book a subject-choice review before the HL History decision", due: "Due 5 Dec", status: "not_started" },
  { title: "Write a one-page note on why Economics", due: "Due 12 Dec", status: "in_progress" },
  { title: "Collect Term 1 report to set a predicted-grade baseline", due: "Due 18 Dec", status: "not_started" },
  { title: "Register for the March 2027 SAT", due: "Due 15 Jan", status: "not_started" },
  { title: "Research three summer programmes in economics or public policy", due: "Due 30 Jan", status: "not_started" },
];
/** The task ticked on camera. */
export const HERO = 4;
// ILLUSTRATIVE: the evidence file the student attaches (a scan of the Term 1 report).
export const EVIDENCE_FILE = "term-1-report.png";
