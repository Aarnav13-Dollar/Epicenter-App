// Profile Builder: gap analysis, matching and a dated plan. Pure and
// deterministic. Gemini may rephrase `why` lines; it never picks or dates one.
import { fieldForMajor, FIELDS, type Field, type Riasec } from "./compass-fields";
import { lifeClause, type UniversityLife } from "./university-life";
import { addDays, nextExpected, OPP_SUBJECTS, VERTICALS, type Opportunity, type Vertical } from "./opportunity-types";

export interface PlanProfile {
  grade: number | null; major: string | null; subjects: string[]; countries: string[]; budgetSensitive: boolean;
  ibPredicted: number | null; activities: { activity?: string; role?: string; duration?: string }[];
  /** Highest verified IB requirement on the student's list for their course, if known. */
  targetIb: { points: number; university: string } | null;
  /** Any target university ranked in the top 20. */
  selectiveTargets: string[];
  /** From a RELEASED Compass only. */
  bridgeFields: string[];
  hasCompass: boolean;
  completed: { title: string; vertical: Vertical }[];
  applications: { status: string; uk: boolean; university: string }[];
  /** Stage 15: everything else we know. Absent means not known, and says nothing. */
  themes?: Riasec[]; life?: UniversityLife | null; predicted?: Record<string, number>;
  /** Fields named in notes this reader may see, with how many notes. */
  noteFields?: string[]; achievements?: { title: string; level: string }[];
}
/** Everything that will be sent has been sent. Building the profile no longer helps these applications. */
export const allSubmitted = (p: Pick<PlanProfile, "applications">) => p.applications.length > 0 && p.applications.every((a) => a.status !== "preparing");

// ---- 3a. Gap analysis ------------------------------------------------------
export type GapStatus = "strong" | "developing" | "gap";
export interface GapRow { vertical: Vertical; level: number; expected: number; status: GapStatus; reason: string }
const RULES: [Vertical, RegExp][] = [
  ["community_impact", /volunteer|tutor|teach|\bngo\b|community|\bcas\b|service|charity|mentor|shelter|clean.?up|fundrais/i],
  ["super_curricular", /research|intern|essay|\bcourse\b|mooc|open.?source|publication|journal|paper|lab\b|summer school|programming contest|competitive programming|olympiad|attachment|podcast|independent project/i],
  ["co_curricular", /debate|model un|\bmun\b|robotic|\bquiz|newspaper|magazine|student council|prefect|coding club|science club|maths? club|economics society|school .*club|editor/i],
  ["academic", /scholar|honou?r roll|academic prize|subject prize/i],
];
export function classifyActivity(a: { activity?: string; role?: string }): Vertical {
  const t = `${a.activity ?? ""} ${a.role ?? ""}`;
  return RULES.find(([, r]) => r.test(t))?.[0] ?? "extracurricular";
}
/** An award for a subject counts as academic; otherwise the same rules as an activity. */
export const classifyAchievement = (title: string): Vertical => (/olympiad|essay|research|publication|paper|journal/i.test(title) ? "super_curricular" : /scholar|honou?r|prize in|academic|subject/i.test(title) ? "academic" : classifyActivity({ activity: title }));
/** 1 for taking part, +1 for leading or a result, +1 for two years or more, +1 for research or an internship. */
export function activityPoints(a: { activity?: string; role?: string; duration?: string }): number {
  let p = 1;
  if (/captain|lead|founder|president|head|editor|secretary|director|organis|organiz|\bplace\b|winner|gold|silver|bronze|finalist|completed|merged/i.test(`${a.role ?? ""}`)) p += 1;
  if (/research|intern|attachment|publication|\blab\b/i.test(`${a.activity ?? ""} ${a.role ?? ""}`)) p += 1;
  const years = /(\d+)\s*(yr|year)/i.exec(a.duration ?? "");
  if (years && Number(years[1]) >= 2) p += 1;
  return p;
}
const toLevel = (points: number) => (points >= 4 ? 3 : points >= 2 ? 2 : points >= 1 ? 1 : 0);

export function expectedLevels(p: Pick<PlanProfile, "countries" | "selectiveTargets">): Record<Vertical, number> {
  const uk = p.countries.some((c) => /kingdom/i.test(c)); const us = p.countries.some((c) => /states|canada/i.test(c));
  return { academic: p.selectiveTargets.length ? 3 : 2, super_curricular: uk || p.selectiveTargets.length ? 3 : 2, co_curricular: us ? 2 : 1, extracurricular: us ? 2 : 1, community_impact: us ? 2 : 1 };
}
export function analyseGaps(p: PlanProfile): GapRow[] {
  const exp = expectedLevels(p);
  return (Object.keys(VERTICALS) as Vertical[]).map((v) => {
    const mine = p.activities.filter((a) => a.activity?.trim() && classifyActivity(a) === v);
    // Recognition beyond school is worth more than taking part.
    const won = (p.achievements ?? []).filter((a) => classifyAchievement(a.title) === v);
    const done = p.completed.filter((c) => c.vertical === v);
    let level: number; let reason: string;
    if (v === "academic") {
      const ib = p.ibPredicted; const t = p.targetIb;
      // A missing prediction is missing data, not a weakness.
      const base = ib === null ? Math.max(1, exp[v] - 1) : t ? (ib >= t.points ? 3 : ib >= t.points - 2 ? 2 : 1) : ib >= 40 ? 3 : ib >= 36 ? 2 : 1;
      level = Math.min(3, base + (done.length || won.some((a) => a.level !== "school") ? 1 : 0));
      reason = ib === null ? "No IB prediction on record yet, so this is provisional." : t ? `Predicted ${ib} against ${t.points} asked by ${t.university}.` : `Predicted ${ib}. No verified requirement on the list to compare with.`;
    } else {
      level = toLevel(mine.reduce((n, a) => n + activityPoints(a), 0) + done.length * 2 + won.reduce((n, a) => n + (a.level === "school" ? 1 : 2), 0));
      const names = [...mine.map((a) => a.activity!), ...won.map((a) => a.title), ...done.map((d) => d.title)];
      reason = names.length ? `${names.slice(0, 2).join(" and ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""}.` : "Nothing on record yet.";
      if (v === "super_curricular" && level < exp[v]) reason += p.selectiveTargets.length ? ` Your list includes ${p.selectiveTargets[0]}, and selective courses weigh this heavily.` : " UK universities weigh this heavily in a personal statement.";
      if (v === "community_impact" && level < exp[v] && exp[v] >= 2) reason += " US applications look for sustained impact.";
    }
    // Nothing at all is a gap, however little is expected.
    const status: GapStatus = level === 0 ? "gap" : level >= exp[v] ? "strong" : level === exp[v] - 1 ? "developing" : "gap";
    return { vertical: v, level, expected: exp[v], status, reason };
  });
}

// ---- Timeline --------------------------------------------------------------
export interface Stage { grade: number; month: string; label: string; target: string; applyBy: string; termEnd: string; note: string | null }
/** UCAS 2027 dates: 15 Oct 2026 and 13 Jan 2027 (ucas.com, read 30 Nov 2026). Later cycles use 15 Oct, which is fixed, and mid-January as expected. */
export function studentStage(grade: number | null, countries: string[], today: string, apps: PlanProfile["applications"] = []): Stage {
  const g = grade ?? 11;
  const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7));
  const yearStart = m >= 6 ? y : y - 1;               // academic year starts mid-year
  const finalYear = yearStart + (12 - Math.min(12, Math.max(9, g))); // autumn of Grade 12
  const oct = `${finalYear}-10-15`; const jan = finalYear === 2026 ? "2027-01-13" : `${finalYear + 1}-01-14`;
  const us = countries.some((c) => /states/i.test(c)); const uk = countries.length === 0 || countries.some((c) => /kingdom/i.test(c));
  const early = us && !uk ? `${finalYear}-11-01` : oct;
  const passed = today > early;
  const applyBy = passed ? jan : early;
  const name = passed ? (uk ? "UCAS January date" : "regular decision deadlines") : uk ? "UCAS" : us ? "Common App early deadlines" : "applications";
  const days = Math.round((Date.parse(applyBy) - Date.parse(today)) / 86_400_000);
  const left = days < 0 ? "after the main deadlines" : days < 60 ? `${Math.max(1, Math.round(days / 7))} weeks to ${name}` : `${Math.ceil(days / 30.44)} months to ${name}`;
  const month = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  const termEnd = m >= 6 && m <= 11 ? `${y}-12-20` : m === 12 ? `${y + 1}-04-15` : m <= 4 ? `${y}-04-15` : `${y}-06-15`;
  if (g === 12 && allSubmitted({ applications: apps })) return { grade: g, month, label: `Grade 12 · ${month} · applications submitted`, target: "decisions", applyBy: `${finalYear + 1}-05-31`, termEnd: `${finalYear + 1}-04-15`, note: "Your applications are in. What helps now is finishing well." };
  // UCAS sent, US still to go: plan towards regular decision, which is usually early January.
  if (g === 12 && apps.some((a) => a.uk) && apps.filter((a) => a.uk).every((a) => a.status !== "preparing") && apps.some((a) => !a.uk && a.status === "preparing") && today < `${finalYear + 1}-01-01`) {
    const weeks = Math.max(1, Math.round((Date.parse(`${finalYear + 1}-01-01`) - Date.parse(today)) / 604_800_000));
    return { grade: g, month, label: `Grade 12 · ${month} · about ${weeks} weeks to regular decision deadlines`, target: "regular decision", applyBy: `${finalYear + 1}-01-01`, termEnd: `${finalYear + 1}-04-15`, note: "Your UCAS application is in. Check each US college's own date." };
  }
  return { grade: g, month, label: `Grade ${g} · ${month} · ${left}`, target: name, applyBy, termEnd: termEnd < addDays(today, 45) ? (m >= 6 ? `${y + 1}-04-15` : `${y}-06-15`) : termEnd, note: days < 0 ? "The main deadlines have passed. This plan looks at what still helps." : null };
}

// ---- 3b/3c. Matching and the plan -------------------------------------------
export type Horizon = "now" | "next" | "later";
export interface PlanItem {
  key: string; kind: "opportunity" | "action"; opportunityId: string | null; title: string; vertical: Vertical; type: string; horizon: Horizon;
  /** What `date` means. Only "deadline" is an official date. */
  date: string | null; dateKind: "deadline" | "expected" | "suggested"; event: string | null;
  hours: number; url: string | null; source: string | null; verifiedAt: string | null; paid: boolean; costNote: string | null; score: number; reasons: string[]; note: string | null; pinned: boolean; addedBy: "engine" | "counsellor";
}
export interface PlanOverrides { pinned: string[]; removed: string[]; added: string[] }
const WEEKLY_HOURS = 3;
const fmt = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export function eligible(o: Opportunity, p: PlanProfile, today: string, stage: Stage): boolean {
  if (o.status !== "approved" || o.india_eligible === false) return false;
  if (!o.grades.includes(stage.grade)) return false;
  if ((p.budgetSensitive || p.life?.budget === "under_15k") && (o.pay_to_play || o.cost_type === "paid")) return false;
  // Close to applying, only short things are worth starting.
  if (stage.grade >= 12 && o.effort_hours > 12) return false;
  if (o.deadline && o.deadline < today) return false;
  // Enough days left to do it properly, at a realistic pace.
  if (o.deadline && (Date.parse(o.deadline) - Date.parse(today)) / 86_400_000 < Math.min(21, Math.max(2, o.effort_hours / WEEKLY_HOURS))) return false;
  if (o.event_date && o.event_date < today) return false;
  return true;
}
/** When this would be due, and whether that date is official, expected or ours. */
export function planDate(o: Opportunity, today: string): { date: string | null; kind: PlanItem["dateKind"] } {
  if (o.deadline) return { date: o.deadline, kind: "deadline" };
  if (o.self_paced) return { date: addDays(today, Math.ceil(Math.min(o.effort_hours, 60) / WEEKLY_HOURS) * 7), kind: "suggested" };
  const exp = nextExpected(o.last_deadline, today);
  return exp ? { date: exp, kind: "expected" } : { date: null, kind: "suggested" };
}
const THEME_FIT: Record<Riasec, [types: string[], subjects: string[], reason: string]> = {
  I: [["research", "paper", "publication", "olympiad", "reading_list"], [], "Your Compass shows you enjoy investigating"],
  R: [["independent_project"], ["engineering", "ai_engineering"], "Your Compass shows you enjoy making real things"],
  A: [["essay_contest", "independent_project"], [], "Your Compass shows you enjoy creating"],
  S: [["community_project"], ["psychology"], "Your Compass shows you enjoy helping people"],
  E: [["competition"], ["business"], "Your Compass shows you enjoy leading and persuading"],
  C: [["competition"], ["computer_science"], "Your Compass shows you enjoy bringing order to information"],
};
const AREA_SUBJECT: Record<string, RegExp> = { economics: /econom/i, business: /business/i, computer_science: /computer/i, ai_engineering: /computer|mathematics/i, engineering: /physics|design/i, political_science_sociology: /history|politic|geography|anthropolog/i, psychology: /psycholog/i, biology_medicine: /biolog|chemist/i };
/** Reasons that come from this student in particular. Each names the fact it rests on. */
export function personal(o: Pick<Opportunity, "type" | "subjects" | "vertical">, p: PlanProfile): { s: number; r: string }[] {
  const out: { s: number; r: string }[] = []; const main = o.subjects[0] ?? "";
  for (const t of p.themes ?? []) { const [types, subjects, r] = THEME_FIT[t]; if (types.includes(o.type) || subjects.includes(main)) { out.push({ s: 7, r }); break; } }
  const venture = p.life?.venture === "started" || p.life?.venture === "want" ? lifeClause("venture", p.life) : null;
  if (venture && (o.type === "independent_project" || main === "business")) out.push({ s: 8, r: `You told us you ${venture}` });
  const g = Object.entries(p.predicted ?? {}).find(([s, n]) => n >= 6 && AREA_SUBJECT[main]?.test(s));
  if (g && o.vertical !== "community_impact") out.push({ s: 6, r: `You're predicted ${g[1]} in ${g[0]}` });
  const noted = FIELDS.find((f) => (p.noteFields ?? []).includes(f.name) && f.subjects[0] === main);
  if (noted && o.vertical !== "community_impact") out.push({ s: 8, r: `Your meeting notes mention ${noted.name.toLowerCase()}` });
  const act = p.activities.find((a) => a.activity && FIELDS.some((f) => f.subjects[0] === main && f.id !== "literature" && f.match.test(a.activity!)));
  if (act) out.push({ s: 5, r: `Builds on ${act.activity}` });
  const win = (p.achievements ?? []).find((a) => FIELDS.some((f) => f.subjects[0] === main && f.match.test(a.title)));
  if (win) out.push({ s: 6, r: `Follows on from ${win.title}` });
  return out;
}
export function scoreOpportunity(o: Opportunity, p: PlanProfile, gaps: GapRow[], today: string): { score: number; reasons: string[] } {
  const field = fieldForMajor(p.major); const reasons: string[] = []; let score = 0;
  const bridges = p.bridgeFields.map((n) => FIELDS.find((f) => f.name === n)).filter((f): f is Field => Boolean(f));
  const primary = o.subjects[0] ?? "";
  // Volunteering is not "about" a subject, so it is matched on need alone.
  const service = o.vertical === "community_impact";
  // Subject areas are broad (one covers history to law), so the wording is too.
  const area = (s: string) => OPP_SUBJECTS[s as keyof typeof OPP_SUBJECTS] ?? s;
  if (service) score += 12;
  else if (field && o.subjects.includes(field.subjects[0] ?? "")) { score += primary === field.subjects[0] ? 40 : 28; reasons.push(new RegExp(`\\b${field.name.split(" ")[0]}`, "i").test(o.title) ? `Directly about ${field.name.toLowerCase()}` : primary === field.subjects[0] ? `In your subject area: ${area(primary)}` : `Open to your subject area: ${area(field.subjects[0]!)}`); }
  else if (field && o.subjects.some((s) => field.subjects.includes(s))) { score += 20; reasons.push(`Related to your subject: ${area(o.subjects.find((s) => field.subjects.includes(s))!)}`); }
  else {
    const b = bridges.find((x) => o.subjects.includes(x.subjects[0] ?? ""));
    if (b) { score += 22; reasons.push(`Explores ${b.name}, a bridge field in your Compass`); }
  }
  const gap = gaps.find((g) => g.vertical === o.vertical);
  if (gap?.status === "gap") { score += 30; reasons.push(`Strengthens ${VERTICALS[o.vertical].toLowerCase()}, one of your biggest gaps`); }
  else if (gap?.status === "developing") { score += 18; reasons.push(`Builds up ${VERTICALS[o.vertical].toLowerCase()}, which is still developing`); }
  // General community and extracurricular work is open to any subject.
  if (!reasons.length) return { score: 0, reasons: [] };
  if (gap?.status !== "gap" && gap?.status !== "developing" && score < 20) return { score: 0, reasons: [] };
  if (score < 20 && !(o.vertical === "community_impact" || o.vertical === "co_curricular")) return { score: 0, reasons: [] };
  const extra = personal(o, p); score += Math.min(24, extra.reduce((n, x) => n + x.s, 0)); reasons.push(...extra.sort((a, b) => b.s - a.s).slice(0, 2).map((x) => x.r));
  const d = planDate(o, today);
  if (d.kind === "deadline" && d.date) { score += 14; reasons.push(`Closes ${fmt(d.date)}, which leaves time for about ${o.effort_hours} hours of work`); }
  else if (o.self_paced) score += 4;
  if (o.cost_type === "free") score += 5; else score -= 4;
  if (o.pay_to_play) score -= 25;
  if (!["course", "publication", "reading_list", "event"].includes(o.type)) score += 8; // doing and being judged says more than taking a course
  if (o.india_eligible === null) score -= 6;
  if ((p.grade ?? 11) < 12 && o.ib_links.some((l) => l === "EE" || l === "IA") && o.vertical === "super_curricular") { score += 4; reasons.push(`Can grow out of your ${o.ib_links.includes("EE") ? "Extended Essay" : "IA"}`); }
  else if (o.ib_links.includes("CAS") && o.vertical === "community_impact") { score += 4; reasons.push("Counts towards CAS"); }
  return { score, reasons };
}
function horizonOf(date: string | null, kind: PlanItem["dateKind"], today: string, stage: Stage, o?: Opportunity): Horizon | null {
  // Something that closes after the student applies can't strengthen the application.
  if (date && date > stage.applyBy) return null;
  if (!date) return stage.grade >= 12 ? null : o?.event_date && o.event_date <= stage.termEnd ? "next" : "later";
  if (kind === "expected") return date <= stage.termEnd ? "next" : "later";
  return date <= addDays(today, 47) ? "now" : date <= stage.termEnd ? "next" : "later";
}
const CAP: Record<Horizon, number> = { now: 4, next: 4, later: 4 };
const toItem = (o: Opportunity, h: Horizon, d: { date: string | null; kind: PlanItem["dateKind"] }, score: number, reasons: string[], extra: Partial<PlanItem> = {}): PlanItem => ({
  key: `opp:${o.id}`, kind: "opportunity", opportunityId: o.id, title: o.title, vertical: o.vertical, type: o.type, horizon: h, date: d.date, dateKind: d.kind, event: o.event_date,
  hours: o.effort_hours, url: o.registration_url, source: o.source_url, verifiedAt: o.verified_at, paid: o.cost_type === "paid", costNote: o.cost_note, score, reasons,
  note: o.india_eligible === null && o.registration_url ? "The official page doesn't confirm eligibility for India. Check before you start." : null, pinned: false, addedBy: "engine", ...extra,
});

/** Things only this student can do with work they already have. */
export function ibActions(p: PlanProfile, opps: Opportunity[], today: string, stage: Stage, gaps: GapRow[]): PlanItem[] {
  if (stage.grade < 11) return [];
  const field = fieldForMajor(p.major); const out: PlanItem[] = [];
  const at = (v: Vertical) => gaps.find((g) => g.vertical === v)!;
  const act = (key: string, title: string, vertical: Vertical, weeks: number, hours: number, reasons: string[]): PlanItem => {
    const due = addDays(today, weeks * 7);
    return { key: `act:${key}`, kind: "action", opportunityId: null, title, vertical, type: "action", horizon: due <= addDays(today, 47) ? "now" : due <= stage.termEnd ? "next" : "later", date: due, dateKind: "suggested", event: null, hours, url: null, source: null, verifiedAt: null, paid: false, costNote: null, score: 50, reasons, note: null, pinned: false, addedBy: "engine" };
  };
  if (stage.grade === 12 && allSubmitted(p)) {
    const interview = p.applications.find((a) => a.status === "interview_requested"); const offers = p.applications.filter((a) => a.status === "offer_received");
    if (interview) out.push(act("interview", `Prepare for your ${interview.university} interview with two timed practice conversations`, "academic", 1, 6, [`${interview.university} has asked for an interview`, "Practice aloud helps more than further reading at this point"]));
    if (offers.length) out.push(act("offer-conditions", `Write down the conditions of your ${offers.length === 1 ? `${offers[0]!.university} offer` : "offers"} and compare them with your predictions`, "academic", 3, 2, [`You hold ${offers.length === 1 ? "an offer" : `${offers.length} offers`}`, "Makes January mocks and final grades concrete"]));
    out.push(act("mocks", "Make a revision plan for January mocks, Higher Level subjects first", "academic", 2, 4, ["Your applications are in, so final grades matter most now"]));
    out.push(act("finish-commitments", "Choose one commitment to hand over well before you leave school", "community_impact", 10, 6, ["Completes CAS and leaves something behind"]));
    return out;
  }
  const main = field?.subjects[0];
  const hl = p.subjects.find((s) => /HL\b/.test(s) && main && new RegExp({ economics: "economics", business: "business", computer_science: "computer science", ai_engineering: "computer science|mathematics", engineering: "physics|design", political_science_sociology: "history|politics|geography|anthropology", psychology: "psychology", biology_medicine: "biology|chemistry" }[main] ?? "^$", "i").test(s));
  const name = hl?.replace(/\s*(HL|SL)\s*$/, "");
  const essay = opps.find((o) => o.type === "essay_contest" && main && o.subjects.includes(main) && eligible(o, p, today, stage));
  if (name && essay && stage.grade === 11 && at("super_curricular").status !== "strong") out.push(act("ia-essay", `Turn your ${name} IA topic into an entry for the ${essay.title}`, "super_curricular", 14, 15, [`You take ${hl}`, "Reuses thinking you are already doing, in a new piece of writing", `Builds up super-curriculars, which are ${at("super_curricular").status === "gap" ? "one of your biggest gaps" : "still developing"}`]));
  const journal = opps.find((o) => o.type === "publication" && main && o.subjects.includes(main) && eligible(o, p, today, stage));
  if (journal && stage.grade === 11) out.push(act("ee-paper", `Choose an Extended Essay question that could become a paper for the ${journal.title.replace(/:.*/, "").replace(/^The /, "")}`, "super_curricular", 10, 8, [name ? `Follows on from ${name}` : `Follows on from ${p.major}`, "A research question chosen early leaves time to publish before you apply"]));
  if (stage.grade === 11 && at("community_impact").status !== "strong") {
    const base = p.activities.find((a) => classifyActivity(a) === "community_impact");
    out.push(act("cas-project", base ? `Lead one new strand of ${base.activity!.replace(/\s*\(CAS\)\s*/i, "")}` : "Start a community project linked to your CAS", "community_impact", 6, 20, [base ? "Builds on something you already do, with you leading it" : "Nothing is recorded in this area yet", "Counts towards CAS"]));
  }
  if (stage.grade === 12) out.push(act("ps-evidence", "List three pieces of evidence from your activities for your personal statement or essays", "super_curricular", 2, 3, ["Uses what you have already done", "Close to your application dates, this helps more than starting something new"]));
  return out;
}

export interface Plan { stage: Stage; gaps: GapRow[]; items: PlanItem[] }
export function buildPlan(p: PlanProfile, opps: Opportunity[], o: PlanOverrides, today: string): Plan {
  const stage = studentStage(p.grade, p.countries, today, p.applications);
  const gaps = analyseGaps(p);
  const actions = ibActions(p, opps, today, stage, gaps).filter((a) => !o.removed.includes(a.key));
  const picked: PlanItem[] = actions.map((a) => ({ ...a, pinned: o.pinned.includes(a.key) }));
  // Pinned and added entries are a counsellor's decision, so they skip scoring (never eligibility of status or date).
  for (const x of opps) {
    const key = `opp:${x.id}`; const forced = o.pinned.includes(key) || o.added.includes(key);
    if (!forced || o.removed.includes(key) || x.status !== "approved" || (x.deadline && x.deadline < today)) continue;
    const d = planDate(x, today); const s = scoreOpportunity(x, p, gaps, today);
    picked.push(toItem(x, horizonOf(d.date, d.kind, today, stage, x) ?? "later", d, 100, s.reasons.length ? s.reasons : ["Chosen for you by your counsellor"], { pinned: o.pinned.includes(key), addedBy: o.added.includes(key) ? "counsellor" : "engine" }));
  }
  const has = new Set(picked.map((x) => x.key));
  const pool = (stage.grade >= 12 && allSubmitted(p) ? [] : opps).filter((x) => !has.has(`opp:${x.id}`) && !o.removed.includes(`opp:${x.id}`) && eligible(x, p, today, stage)).flatMap((x) => {
    const { score, reasons } = scoreOpportunity(x, p, gaps, today); const d = planDate(x, today); const h = horizonOf(d.date, d.kind, today, stage, x);
    return score > 0 && h ? [{ x, score, reasons, d, h }] : [];
  });
  // Greedy with diversity: each further item of one area, type or organiser is worth less.
  const limit = stage.grade >= 12 ? 8 : 12;
  while (picked.length < limit && pool.length) {
    const value = (c: (typeof pool)[number]) => c.score - 12 * picked.filter((q) => q.vertical === c.x.vertical).length - 14 * picked.filter((q) => q.type === c.x.type && q.kind === "opportunity").length;
    pool.sort((a, b) => value(b) - value(a) || a.x.title.localeCompare(b.x.title));
    const c = pool.shift()!;
    if (picked.filter((q) => q.horizon === c.h).length >= CAP[c.h]) continue;
    if (c.x.type === "course" && picked.filter((q) => q.type === "course").length >= 3) continue;
    picked.push(toItem(c.x, c.h, c.d, c.score, c.reasons));
  }
  const order: Record<Horizon, number> = { now: 0, next: 1, later: 2 };
  picked.sort((a, b) => order[a.horizon] - order[b.horizon] || Number(b.pinned) - Number(a.pinned) || (a.date ?? "9").localeCompare(b.date ?? "9") || a.title.localeCompare(b.title));
  return { stage, gaps, items: picked };
}
