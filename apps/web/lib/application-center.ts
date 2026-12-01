import type { ApplicationStatus, Decision } from "@/lib/status-display";

export interface AppRow { id: string; student_id: string; name: string; status: ApplicationStatus; decision: Decision | null; university: string; course: string | null; country: string | null; deadline: string | null }
export type System = "UCAS" | "Common App" | "Other";
export interface StudentApps { studentId: string; name: string; apps: (AppRow & { system: System })[]; split: [System, number][]; next: { date: string; university: string } | null; summary: string }
/** A verified application system wins. Otherwise the country decides, and only for the two we are sure of. */
export function systemOf(a: Pick<AppRow, "university" | "country">, verified: Map<string, string | null>): System {
  const v = verified.get(a.university) ?? ""; if (/ucas/i.test(v)) return "UCAS"; if (/common app/i.test(v)) return "Common App";
  if (v) return "Other";
  return /kingdom/i.test(a.country ?? "") ? "UCAS" : /united states/i.test(a.country ?? "") ? "Common App" : "Other";
}
const plural = (n: number, w: string) => `${n} ${w}`;
export function statusSummary(apps: Pick<AppRow, "status" | "decision">[]): string {
  const n = (f: (a: Pick<AppRow, "status" | "decision">) => boolean) => apps.filter(f).length; const out: string[] = [];
  const accepted = n((a) => a.decision === "accepted"); if (accepted) out.push(plural(accepted, "accepted"));
  const offers = n((a) => a.status === "offer_received" && a.decision !== "accepted" && a.decision !== "declined"); if (offers) out.push(`${offers} ${offers === 1 ? "offer" : "offers"}`);
  const interviews = n((a) => a.status === "interview_requested"); if (interviews) out.push(`${interviews} ${interviews === 1 ? "interview" : "interviews"}`);
  const submitted = n((a) => a.status === "submitted"); if (submitted) out.push(plural(submitted, "submitted")); const preparing = n((a) => a.status === "preparing"); if (preparing) out.push(plural(preparing, "preparing"));
  const declined = n((a) => a.decision === "declined"); if (declined) out.push(plural(declined, "declined")); const no = n((a) => a.status === "rejected"); if (no) out.push(plural(no, "not offered"));
  return out.join(" · ");
}
/** One row per student, the nearest deadline still ahead first. */
export function groupApplications(rows: AppRow[], verified: Map<string, string | null>, today: string): StudentApps[] {
  const by = new Map<string, AppRow[]>(); for (const r of rows) by.set(r.student_id, [...(by.get(r.student_id) ?? []), r]);
  return [...by.values()].map((list): StudentApps => {
    const apps = list.map((a) => ({ ...a, system: systemOf(a, verified) })).sort((a, b) => a.system.localeCompare(b.system) * -1 || (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || a.university.localeCompare(b.university));
    const next = list.filter((a) => a.status === "preparing" && a.deadline && a.deadline >= today).sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0];
    return { studentId: list[0]!.student_id, name: list[0]!.name, apps, split: (["UCAS", "Common App", "Other"] as System[]).flatMap((s): [System, number][] => { const n = apps.filter((a) => a.system === s).length; return n ? [[s, n]] : []; }), next: next ? { date: next.deadline!, university: next.university } : null, summary: statusSummary(list) };
  }).sort((a, b) => (a.next?.date ?? "9").localeCompare(b.next?.date ?? "9") || a.name.localeCompare(b.name));
}
