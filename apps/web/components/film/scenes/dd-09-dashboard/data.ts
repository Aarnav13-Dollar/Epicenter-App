// Fixed demo data for dd-09-dashboard, read off the Step 0 capture
// film-out/demo-day/reference/09-1-home.png / 09-3-review.png (the demo counsellor's real dashboard,
// Monday 7 Dec 2026), with the film-only counsellor name (dd/cast.ts). Item labels are cut where the
// app truncates them; nothing beyond what the app showed is invented, except where marked.
import type { AttentionItem } from "@/components/counsellor/attention-list-card";
import type { OverdueStudent } from "@/lib/overdue";
import { scrub } from "@/components/film/dd/cast";

export const EYEBROW = "Monday, December 7";

// Daily digest (AI-generated, passive; grounded lines exactly as the capture shows them).
export const DIGEST = [
  "2 tasks are pending your confirmation, students: Saanvi Krishnamurthy.",
  "2 application requirements are awaiting your review.",
  "4 tasks are overdue, students: Aniruddh Kulkarni, Saanvi Krishnamurthy.",
  "2 new university suggestions are awaiting review, students: Aniruddh Kulkarni.",
];

// ILLUSTRATIVE (film only): the capture's Today card is empty ("No meetings scheduled today"). The VO
// names "today's meetings", so two meetings with students on the real caseload fill it. Times only,
// in the app's own row format; no content is attributed to them.
export const MEETINGS = [
  { time: "11:00 AM", name: "Saanvi Krishnamurthy" },
  { time: "2:30 PM", name: "Dhruv Nambiar" },
];

const item = (id: string, label: string, meta: string): AttentionItem => ({ id, label: scrub(label), meta, href: "#" });
export const DEADLINES: AttentionItem[] = [item("d1", "Aniruddh Kulkarni, Hour of AI", "11 Dec"), item("d2", "Saanvi Krishnamurthy, Hour of AI", "11 Dec")];
export const ATTENTION: AttentionItem[] = [item("r1", "Aniruddh Kulkarni", "Stalled task"), item("r2", "Saanvi Krishnamurthy", "Stalled task")];
// "Ms Dsouza" in the seed task text goes through scrub() (no real staff names on screen).
export const AWAITING: AttentionItem[] = [
  item("a1", "Saanvi Krishnamurthy, Ask Ms Dsouza (HL Biology) for a US recommendation", "Task"),
  item("a2", "Saanvi Krishnamurthy, Draft the Common App personal essay", "Task"),
  item("a3", "Saanvi Krishnamurthy, Common App personal essay", "Requirement"),
  item("a4", "Saanvi Krishnamurthy, Michigan community essay", "Requirement"),
  item("a5", "Aniruddh Kulkarni, National University of Singapore", "Shortlist"),
  item("a6", "Aniruddh Kulkarni, Massachusetts Institute of Technology", "Shortlist"),
];
// Overdue rows stay collapsed in the shot; titles aren't shown, so neutral placeholders keep counts right.
export const OVERDUE: OverdueStudent[] = [
  { studentId: "saanvi", name: "Saanvi Krishnamurthy", longest: 17, items: [{ id: "o1", title: "", days: 17 }, { id: "o2", title: "", days: 9 }, { id: "o3", title: "", days: 2 }] },
  { studentId: "aniruddh", name: "Aniruddh Kulkarni", longest: 2, items: [{ id: "o4", title: "", days: 2 }] },
];
