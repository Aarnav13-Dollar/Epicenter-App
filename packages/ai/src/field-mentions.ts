// Which university fields a text is about, by the same patterns that read a
// stated major. Rule-based on purpose: it works with no model, and a mention can
// always be pointed at.
import { FIELDS, type Field } from "./compass-fields";

// These patterns are too common in ordinary prose to count as a subject.
const LOOSE: Record<string, RegExp> = { education: /\b(education(al)? (studies|research|policy)|teacher training|study teaching)\b/i, literature: /\b(english literature|literature|philosophy|history)\b/i, urban_planning: /\b(urban (studies|planning)|city planning)\b/i, media: /\b(journalism|film studies|media studies|film-?making)\b/i, business: /\b(business|management|entrepreneur\w*|marketing)\b/i, engineering: /\b(engineering)\b/i, law: /\b(law school|study law|llb|legal studies|law degree|moot court)\b/i, civil: /\b(civil engineering|structural engineering)\b/i, medicine: /\b(medicine|mbbs|medical school)\b/i, environment: /\b(environmental (science|studies)|climate|sustainab\w+|ecology)\b/i, economics: /\beconom(ics|etrics|ist)\b|\becon\b/i };
const NEG = /\b(no|not|doesn'?t|does not|don'?t|do not|never|isn'?t|is not|rather than|instead of|less interested in|rules? out|drop(ped|ping)?)\b[^.;]{0,60}$/i;
// Activities rarely name a subject, so the common ones are read by what they are.
const ACTIVITY: [RegExp, string[]][] = [[/model un|\bmun\b|youth parliament/i, ["politics"]], [/debate|moot/i, ["law", "politics"]], [/robotic/i, ["engineering", "computer_science"]], [/programming|coding|open.?source|hackathon|software/i, ["computer_science"]], [/\bncbs\b|\blab\b|biolog/i, ["biology"]], [/science magazine|newspaper|journalis|editor/i, ["media"]], [/tutor|teach/i, ["education"]], [/econom/i, ["economics"]], [/business|start-?up|entrepreneur|commerce/i, ["business"]], [/math/i, ["mathematics"]], [/psycholog/i, ["psychology"]], [/environment|climate|sustainab/i, ["environment"]], [/physics|astronom/i, ["physics"]], [/sociolog|social research/i, ["sociology"]]];
export const activityFields = (texts: string[]): Field[] => { const ids = new Set(texts.flatMap((t) => ACTIVITY.filter(([re]) => re.test(t)).flatMap(([, f]) => f))); return FIELDS.filter((f) => ids.has(f.id)); };
export function fieldMentions(texts: (string | null | undefined)[]): Field[] {
  const hits = new Map<string, number>();
  for (const t of texts) if (t) for (const f of FIELDS) {
    const re = new RegExp((LOOSE[f.id] ?? f.match).source, "gi");
    for (const m of t.matchAll(re)) if (!NEG.test(t.slice(Math.max(0, m.index - 80), m.index))) { hits.set(f.id, (hits.get(f.id) ?? 0) + 1); break; }
  }
  return FIELDS.filter((f) => hits.has(f.id)).sort((a, b) => hits.get(b.id)! - hits.get(a.id)! || a.id.localeCompare(b.id));
}
