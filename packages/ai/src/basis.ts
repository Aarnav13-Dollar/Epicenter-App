// "Based on", with reasons (Stage 15 A4). Pure, client-safe. Each part names a
// source that was really read and quotes a fact from it; nothing read, nothing said.
import { lifeClause, type LifeKey, type UniversityLife } from "./university-life";
import type { Riasec } from "./compass-fields";

export interface BasisPart { source: "compass" | "life" | "profile" | "grades" | "activities" | "achievements" | "notes" | "private_notes"; label: string; because: string | null }
export interface BasisInput {
  student: boolean; themes: Riasec[]; hasCompass: boolean; life: UniversityLife | null; major: string | null;
  predicted: Record<string, number>; ibTotal: number | null; activities: string[]; achievements: string[]; notes: number; privateNotes: number; noteFields: string[];
}
const ENERGY: Record<Riasec, string> = { R: "making things", I: "investigating", A: "creating", S: "helping people", E: "leading and starting things", C: "organising" };
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const third = (s: string) => s.replace(/\b(know|around) you\b/g, "$1 them").replace(/\byourself\b/g, "themself").replace(/\byour\b/g, "their").replace(/\byou\b/g, "they");

export function basedOn(b: BasisInput): BasisPart[] {
  const you = b.student ? "your" : "the"; const say = (s: string) => (b.student ? s : third(s)); const out: BasisPart[] = [];
  if (b.hasCompass) out.push({ source: "compass", label: b.student ? "your Compass" : "the Compass", because: b.themes.length ? say(`you're energised by ${and(b.themes.slice(0, 2).map((t) => ENERGY[t]))}`).replace("they're", "they are") : null });
  const told = (["setting", "teaching", "breadth", "venture", "budget"] as LifeKey[]).flatMap((k) => { const c = b.life && lifeClause(k, b.life); return c ? [c] : []; }).slice(0, 2);
  if (b.life) out.push({ source: "life", label: `${you} University & life answers`, because: told.length ? say(`you ${and(told)}`) : null });
  if (b.major) out.push({ source: "profile", label: `${you} profile`, because: say(`you want to study ${b.major}`) });
  const best = Object.entries(b.predicted).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 2);
  if (best.length) out.push({ source: "grades", label: `IB ${and(best.map(([s, g]) => `${s} predicted ${g}`))}`, because: b.ibTotal ? `total ${b.ibTotal}` : null });
  else if (b.ibTotal) out.push({ source: "grades", label: `IB prediction ${b.ibTotal}`, because: null });
  if (b.activities.length) out.push({ source: "activities", label: `${b.activities.length} ${b.activities.length === 1 ? "activity" : "activities"}`, because: `including ${b.activities[0]}` });
  if (b.achievements.length) out.push({ source: "achievements", label: `${b.achievements.length} ${b.achievements.length === 1 ? "achievement" : "achievements"}`, because: `including ${b.achievements[0]}` });
  if (b.notes) out.push({ source: "notes", label: `${b.notes} meeting ${b.notes === 1 ? "note" : "notes"}`, because: b.noteFields.length ? `mentioning ${and(b.noteFields.slice(0, 2))}` : null });
  if (b.privateNotes && !b.student) out.push({ source: "private_notes", label: `${b.privateNotes} counsellor-only ${b.privateNotes === 1 ? "note" : "notes"}`, because: null });
  return out;
}
export const basisText = (parts: BasisPart[]) => (parts.length ? `Based on: ${parts.map((p) => (p.because ? `${p.label} (${p.because})` : p.label)).join(", ")}` : "");
