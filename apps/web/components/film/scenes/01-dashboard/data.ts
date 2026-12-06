// Fixed demo data for 01-dashboard, read off film-out/reference/counsellor-dashboard-desktop.png
// (Lakshmi's real dashboard, 6 Dec 2026). Item titles are cut where the screenshot truncates them:
// nothing beyond what the app showed is invented.
import type { AttentionItem } from "@/components/counsellor/attention-list-card";
import type { OverdueStudent } from "@/lib/overdue";

export const EYEBROW = "Sunday, December 6";
export const FIRST_NAME = "Lakshmi";
export const EMAIL = "l.venkataraman@indusdemo.test";

const s = (id: string, label: string, meta: string): AttentionItem => ({ id, label, meta, href: "#" });
export const AWAITING: AttentionItem[] = [
  s("a1", "Saanvi Krishnamurthy, Ask Ms Dsouza (HL …", "Task"),
  s("a2", "Saanvi Krishnamurthy, Draft the Common …", "Task"),
  s("a3", "Saanvi Krishnamurthy, Common Ap…", "Requirement"),
  s("a4", "Saanvi Krishnamurthy, Michigan co…", "Requirement"),
  s("a5", "Aniruddh Kulkarni, National University o…", "Shortlist"),
  s("a6", "Aniruddh Kulkarni, Massachusetts Instit…", "Shortlist"),
];

// Overdue: Saanvi, longest 16 days, 3 items; Aniruddh, 1 day, 1 item. Item titles aren't shown
// collapsed, so neutral placeholders keep the counts right (the rows stay closed in the film).
export const OVERDUE: OverdueStudent[] = [
  { studentId: "saanvi", name: "Saanvi Krishnamurthy", longest: 16, items: [{ id: "o1", title: "", days: 16 }, { id: "o2", title: "", days: 9 }, { id: "o3", title: "", days: 2 }] },
  { studentId: "aniruddh", name: "Aniruddh Kulkarni", longest: 1, items: [{ id: "o4", title: "", days: 1 }] },
];
