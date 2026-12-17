// Templated answers for Ask Epicenter. Pure: each takes records that were read
// through the student's own RLS-scoped client and returns the answer, its source
// chips, suggested next steps and the records it used. With Gemini off, these
// ARE the answers; with it on, Gemini may only reword them (grounding-checked).
import type { ChatAnswer, ChatSource, ChatSuggestion, HelpArticle, SafetyLevel } from "../../../../packages/ai/src/student-chat";
import { checkScholarship, FUNDING_QUESTIONS, schemesFor, type AidPolicy, type EligibilityFacts, type Scholarship } from "../../../../packages/ai/src/funding";

export const DAILY_LIMIT = 30;

export const fmt = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const SRC = {
  profile: { type: "profile", label: "My Profile", href: "/student/profile" } as ChatSource,
  roadmap: { type: "roadmap", label: "Roadmap", href: "/student/roadmap" } as ChatSource,
  shortlist: { type: "shortlist", label: "College Shortlist", href: "/student/shortlist" } as ChatSource,
  application: { type: "application", label: "My Application", href: "/student/application" } as ChatSource,
  compass: { type: "compass", label: "Your Compass", href: "/student/assessments" } as ChatSource,
  notes: { type: "notes", label: "Notes", href: "/student/notes" } as ChatSource,
};
const help = (a: HelpArticle): ChatSource => ({ type: "help", label: `Help: ${a.title}`, href: a.link });
const not = (text: string, sources: ChatSource[], suggestions: ChatSuggestion[] = []): ChatAnswer => ({ kind: "not_found", text, sources, suggestions, records: [] });

// ---------- Records (what the retriever reads) ----------
export interface GradeRow { subject: string; level: string | null; term: string | null; grade: string; source: string }
export interface ProfileRec {
  intended_major: string | null; career_interest: string | null; subjects: string[]; preferred_countries: string[];
  test_scores: Record<string, string | number>; predicted_grades: Record<string, number>; extracurriculars: { activity?: string; role?: string }[];
  achievements: string[];
}
export interface TaskRow { title: string; status: string; due_date: string | null; milestone: string | null }
export interface ShortlistRow { university_name: string; course: string | null; category: string | null; status: string; deadline: string | null }
export interface ApplicationRow { university: string; course: string | null; status: string; decision: string | null; deposit_deadline: string | null; requirements: { title: string; status: string }[] }
export interface CompassRec { summary: string[]; fields: string[] }
export interface NoteRow { created_at: string; type: string; text: string }
export interface UniversityRec {
  id: string; name: string; country: string; city: string | null; setting: string | null; acceptanceRate: number | null; typicalIbPoints: number | null;
  ibText: string | null; ibByCourse: { course: string; points: number }[]; deadlines: string | null; tuition: number | null; currency: string | null;
  qsRank: number | null; applicationSystem: string | null; flagship: string[]; courses: string[]; scholarships: string[];
}
export interface OpportunityRec { title: string; organiser: string; when: string; type: string; cost: string }

const TEST_NAMES = ["SAT", "ACT", "IELTS", "TOEFL", "GPA", "Duolingo", "AP"];
const SUBJECTS = ["physics", "chemistry", "biology", "mathematics", "maths", "math", "economics", "history", "english", "french", "spanish", "hindi", "german", "computer science", "geography", "psychology", "business", "art", "music", "philosophy", "global politics", "literature"];
const STATUS: Record<string, string> = { not_started: "to do", in_progress: "in progress", pending_review: "waiting for counsellor review", complete: "complete" };
const APP_STATUS: Record<string, string> = { preparing: "preparing", submitted: "submitted", interview_requested: "interview requested", offer_received: "offer received", rejected: "not successful" };

// ---------- The student's own data ----------
export function gradesAnswer(q: string, p: ProfileRec | null, grades: GradeRow[]): ChatAnswer {
  const ql = q.toLowerCase();
  const scores = Object.entries(p?.test_scores ?? {});
  const test = TEST_NAMES.find((t) => new RegExp(`\\b${t}\\b`, "i").test(q));
  if (test) {
    const hit = scores.find(([k]) => k.toLowerCase().includes(test.toLowerCase()));
    if (!hit) return not(`There's no ${test} score in your profile yet. If you have one, add it under Academics on My Profile.`, [SRC.profile], [{ label: "Open My Profile", href: "/student/profile" }]);
    return { kind: "answer", text: `Your ${hit[0]} score on record is ${hit[1]}.`, sources: [SRC.profile], suggestions: [], records: [{ test: hit[0], score: hit[1] }] };
  }
  const predicted = Object.entries(p?.predicted_grades ?? {});
  const subject = SUBJECTS.find((s) => new RegExp(`\\b${s}\\b`).test(ql));
  if (subject) {
    const key = subject.startsWith("math") ? "math" : subject;
    const g = grades.filter((r) => r.subject.toLowerCase().includes(key));
    const pr = predicted.filter(([k]) => k.toLowerCase().includes(key));
    if (!g.length && !pr.length) return not(`I can't find a ${subject} grade in your record on Epicenter. If it's missing, tell your counsellor or add your predicted grades on My Profile.`, [SRC.profile]);
    const lines = [...g.map((r) => `${r.subject}${r.level ? ` ${r.level}` : ""}${r.term ? ` (${r.term})` : ""}: ${r.grade}`), ...pr.map(([k, v]) => `${k} predicted: ${v}`)];
    return { kind: "answer", text: `Here's what's on record: ${lines.join("; ")}.`, sources: [SRC.profile], suggestions: [], records: [...g, ...pr.map(([k, v]) => ({ subject: k, predicted: v }))] };
  }
  const wantsPredicted = /predict/.test(ql);
  const parts: string[] = [];
  if (!wantsPredicted && grades.length) parts.push(`Grades on record: ${grades.slice(0, 12).map((r) => `${r.subject}${r.level ? ` ${r.level}` : ""}${r.term ? ` (${r.term})` : ""} ${r.grade}`).join("; ")}.`);
  if (predicted.length) parts.push(`IB predicted grades: ${predicted.map(([k, v]) => `${k} ${v}`).join("; ")}.`);
  if (!wantsPredicted && scores.length) parts.push(`Test scores: ${scores.map(([k, v]) => `${k} ${v}`).join("; ")}.`);
  if (!parts.length) return not(wantsPredicted ? "There are no predicted grades in your profile yet. You can add them on My Profile." : "Your record on Epicenter doesn't have any grades or test scores yet. You can add predicted grades and test scores on My Profile.", [SRC.profile], [{ label: "Open My Profile", href: "/student/profile" }]);
  return { kind: "answer", text: parts.join(" "), sources: [SRC.profile], suggestions: [], records: [{ grades, predicted: p?.predicted_grades ?? {}, test_scores: wantsPredicted ? {} : p?.test_scores ?? {} }] };
}

export function profileAnswer(p: ProfileRec | null): ChatAnswer {
  if (!p) return not("I couldn't find your profile. Finish onboarding or open My Profile to fill it in.", [SRC.profile]);
  const parts: string[] = [];
  if (p.intended_major) parts.push(`intended major: ${p.intended_major}`);
  if (p.career_interest) parts.push(`career interest: ${p.career_interest}`);
  if (p.preferred_countries.length) parts.push(`preferred countries: ${list(p.preferred_countries)}`);
  if (p.subjects.length) parts.push(`subjects: ${list(p.subjects)}`);
  const acts = p.extracurriculars.flatMap((a) => (a.activity ? [a.activity] : []));
  if (acts.length) parts.push(`extracurriculars: ${list(acts.slice(0, 6))}`);
  if (p.achievements.length) parts.push(`achievements: ${list(p.achievements.slice(0, 5))}`);
  if (!parts.length) return not("Your profile is mostly empty so far. Add your major, subjects and activities on My Profile.", [SRC.profile], [{ label: "Open My Profile", href: "/student/profile" }]);
  return { kind: "answer", text: `Your profile says: ${parts.join("; ")}.`, sources: [SRC.profile], suggestions: [], records: [{ ...p, test_scores: undefined }] };
}

const byDue = (a: { due_date: string | null }, b: { due_date: string | null }) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
export function roadmapAnswer(tasks: TaskRow[], today: string): ChatAnswer {
  if (!tasks.length) return not("There are no tasks on your roadmap yet. Your counsellor adds them, or you can add ideas from Profile Builder.", [SRC.roadmap], [{ label: "Open Profile Builder", href: "/student/builder" }]);
  const open = tasks.filter((t) => t.status === "not_started" || t.status === "in_progress").sort(byDue);
  const waiting = tasks.filter((t) => t.status === "pending_review");
  const done = tasks.filter((t) => t.status === "complete").length;
  const overdue = open.filter((t) => t.due_date && t.due_date < today);
  const next = open.slice(0, 3).map((t) => `${t.title}${t.due_date ? ` (due ${fmt(t.due_date)})` : ""}`);
  const parts = [`You have ${plural(open.length, "open task")} on your roadmap${done ? `, and ${done} complete` : ""}.`];
  if (next.length) parts.push(`Next up: ${next.join("; ")}.`);
  if (overdue.length) parts.push(overdue.length === 1 ? "1 task is past its due date." : `${overdue.length} tasks are past their due dates.`);
  if (waiting.length) parts.push(`${plural(waiting.length, "task is", "tasks are")} waiting for your counsellor's review: ${list(waiting.map((t) => t.title))}.`);
  return { kind: "answer", text: parts.join(" "), sources: [SRC.roadmap], suggestions: [{ label: "Open your roadmap", href: "/student/roadmap" }], records: [...open.slice(0, 8), ...waiting].map((t) => ({ ...t, status: STATUS[t.status] ?? t.status })) };
}

export function deadlinesAnswer(tasks: TaskRow[], shortlist: ShortlistRow[], apps: ApplicationRow[], today: string): ChatAnswer {
  const items = [
    ...tasks.filter((t) => t.due_date && t.status !== "complete").map((t) => ({ date: t.due_date!, what: `${t.title} (roadmap task${t.status === "pending_review" ? ", waiting for review" : ""})`, src: SRC.roadmap })),
    ...shortlist.filter((s) => s.deadline).map((s) => ({ date: s.deadline!, what: `${s.university_name} application deadline (on your shortlist)`, src: SRC.shortlist })),
    ...apps.filter((a) => a.deposit_deadline).map((a) => ({ date: a.deposit_deadline!, what: `${a.university} deposit deadline`, src: SRC.application })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const overdue = items.filter((i) => i.date < today);
  const upcoming = items.filter((i) => i.date >= today).slice(0, 6);
  if (!items.length) return not("I don't see any dated deadlines in your roadmap, shortlist or applications. If you're expecting one, ask your counsellor to add it.", [SRC.roadmap, SRC.shortlist]);
  const parts: string[] = [];
  if (upcoming.length) parts.push(`Coming up: ${upcoming.map((i) => `${fmt(i.date)}: ${i.what}`).join("; ")}.`);
  else parts.push("Nothing dated is coming up.");
  if (overdue.length) parts.push(`Past due: ${overdue.slice(0, 4).map((i) => `${i.what}, ${fmt(i.date)}`).join("; ")}.`);
  const sources = [...new Map([...upcoming, ...overdue].map((i) => [i.src.href, i.src])).values()];
  return { kind: "answer", text: parts.join(" "), sources, suggestions: [{ label: "Open your roadmap", href: "/student/roadmap" }], records: [...upcoming, ...overdue.slice(0, 4)].map((i) => ({ date: i.date, formatted: fmt(i.date), what: i.what })) };
}

export function shortlistAnswer(rows: ShortlistRow[]): ChatAnswer {
  if (!rows.length) return not("Your college shortlist is empty so far. Browse universities and press Add to list to suggest one to your counsellor.", [SRC.shortlist], [{ label: "Browse universities", href: "/student/universities" }]);
  const groups = (["reach", "target", "safety"] as const).map((c) => [c, rows.filter((r) => r.category === c)] as const).filter(([, r]) => r.length);
  const unc = rows.filter((r) => !r.category);
  const parts = groups.map(([c, r]) => `${c}: ${list(r.map((x) => x.university_name))}`);
  if (unc.length) parts.push(`not yet categorised: ${list(unc.map((x) => x.university_name))}`);
  const waiting = rows.filter((r) => r.status === "awaiting_review" || r.status === "suggested").length;
  return { kind: "answer", text: `Your shortlist has ${plural(rows.length, "university", "universities")}. ${parts.join("; ")}.${waiting ? ` ${plural(waiting, "suggestion is", "suggestions are")} still waiting for your counsellor.` : ""}`, sources: [SRC.shortlist], suggestions: [], records: rows };
}

export function applicationsAnswer(apps: ApplicationRow[]): ChatAnswer {
  if (!apps.length) return not("You don't have any applications on Epicenter yet. Your counsellor turns shortlist entries into applications.", [SRC.application, SRC.shortlist]);
  const lines = apps.slice(0, 6).map((a) => {
    const open = a.requirements.filter((r) => r.status !== "complete").length;
    return `${a.university}${a.course ? ` (${a.course})` : ""}: ${APP_STATUS[a.status] ?? a.status}${a.decision ? `, you ${a.decision} the offer` : ""}${open ? `, ${plural(open, "requirement")} still open` : ""}${a.deposit_deadline ? `, deposit due ${fmt(a.deposit_deadline)}` : ""}`;
  });
  return { kind: "answer", text: `${lines.join(". ")}.`, sources: [SRC.application], suggestions: [{ label: "Open My Application", href: "/student/application" }], records: apps };
}

export function compassAnswer(c: CompassRec | null): ChatAnswer {
  if (!c) return not("Your Compass hasn't been released to you yet. When you've done the assessments, your counsellor reviews the results and releases it.", [SRC.compass], [{ label: "Open Assessments", href: "/student/assessments" }]);
  const parts: string[] = [];
  if (c.summary.length) parts.push(c.summary.slice(0, 3).join(" "));
  if (c.fields.length) parts.push(`Fields it points to: ${list(c.fields.slice(0, 5))}.`);
  return { kind: "answer", text: parts.join(" ") || "Your Compass is released. Open it to read it in full.", sources: [SRC.compass], suggestions: [], records: [c] };
}

export function notesAnswer(notes: NoteRow[]): ChatAnswer {
  if (!notes.length) return not("There are no notes shared with you yet.", [SRC.notes]);
  const lines = notes.slice(0, 3).map((n) => `${fmt(n.created_at)} (${n.type === "student_update" ? "your update" : "meeting"}): ${n.text.length > 200 ? `${n.text.slice(0, 200)}…` : n.text}`);
  return { kind: "answer", text: `The latest notes shared with you: ${lines.join(" ")}`, sources: [SRC.notes], suggestions: [], records: notes.slice(0, 3) };
}

// ---------- Universities and opportunities (Epicenter's own tables) ----------
const money = (n: number, cur: string | null) => `${n.toLocaleString("en-GB")} ${cur ?? ""}`.trim();
export function universityAnswer(q: string, u: UniversityRec, onList: ShortlistRow | null, major: string | null): ChatAnswer {
  const ql = q.toLowerCase();
  const src: ChatSource = { type: "university", label: u.name, href: `/student/universities/${u.id}` };
  type Field = { key: string; asks: RegExp; label: string; value: string | null };
  const ibCourse = u.ibByCourse.find((c) => (major && c.course.toLowerCase().includes(major.toLowerCase())) || ql.includes(c.course.toLowerCase()));
  const fields: Field[] = [
    { key: "acceptance", asks: /accept|admit|admission rate|chance|selective|get in/, label: "acceptance rate", value: u.acceptanceRate !== null ? `The acceptance rate on record is ${u.acceptanceRate}%.` : null },
    { key: "ib", asks: /\bib\b|points|requirement|entry|grades? (do i )?need|what grades/, label: "IB requirement", value: ibCourse ? `For ${ibCourse.course}, the IB requirement on record is ${ibCourse.points} points.` : u.typicalIbPoints !== null ? `The typical IB requirement on record is ${u.typicalIbPoints} points.${u.ibText ? ` ${u.ibText}` : ""}` : u.ibText },
    { key: "deadline", asks: /deadline|when (do|should|can) i apply|due|closing/, label: "application deadline", value: u.deadlines ? `Deadlines on record: ${u.deadlines}` : null },
    { key: "tuition", asks: /tuition|fees?|cost|expensive|price|afford/, label: "international tuition", value: u.tuition !== null ? `International tuition on record: ${money(u.tuition, u.currency)} a year.` : null },
    { key: "rank", asks: /rank|ranking|qs/, label: "QS ranking", value: u.qsRank !== null ? `QS World University Ranking on record: ${u.qsRank}.` : null },
    { key: "where", asks: /where|location|city|campus|country|located/, label: "location", value: `${u.name} is in ${[u.city, u.country].filter(Boolean).join(", ")}${u.setting ? ` (${u.setting} campus)` : ""}.` },
    { key: "courses", asks: /course|courses|major|majors|program|programme|subjects? (do|does|can)|offer|study/, label: "courses", value: (u.flagship.length || u.courses.length) ? `Courses on record include ${list((u.flagship.length ? u.flagship : u.courses).slice(0, 8))}.` : null },
    { key: "system", asks: /apply|application system|ucas|common app|how to apply/, label: "application system", value: u.applicationSystem ? `You apply through ${u.applicationSystem}.` : null },
  ];
  let asked = fields.filter((f) => f.asks.test(ql));
  const overview = !asked.length;
  if (overview) asked = fields.filter((f) => ["where", "system", "rank", "acceptance", "ib", "tuition"].includes(f.key) && f.value);
  const known = asked.filter((f) => f.value);
  const missing = asked.filter((f) => !f.value);
  const parts = known.map((f) => f.value!);
  if (missing.length) parts.push(`Epicenter doesn't have a verified ${list(missing.map((f) => f.label))} for ${u.name}, so I won't guess. The university's own website is the place to check.`);
  if (onList) parts.push(`It's on your shortlist${onList.category ? ` as a ${onList.category}` : ""}${onList.deadline ? `, with a deadline of ${fmt(onList.deadline)}` : ""}.`);
  const sources = [src, ...(onList ? [SRC.shortlist] : [])];
  const suggestions = onList ? [] : [{ label: "Add it to your list?", href: `/student/universities/${u.id}` }];
  const records = [{ university: u.name, ...Object.fromEntries(known.map((f) => [f.label, f.value])), ...(onList ? { shortlist: { ...onList, deadline_formatted: onList.deadline ? fmt(onList.deadline) : null } } : {}) }];
  if (!known.length && !onList) return { kind: "not_found", text: parts.join(" "), sources, suggestions, records: [] };
  return { kind: "answer", text: parts.join(" "), sources, suggestions, records };
}

export function unknownUniversityAnswer(name: string): ChatAnswer {
  return not(`I don't have verified information about ${name} in Epicenter's university database, so I won't guess at its facts or deadlines. You can browse the universities Epicenter holds, or ask your counsellor.`, [{ type: "university", label: "Universities", href: "/student/universities" }], [{ label: "Browse universities", href: "/student/universities" }]);
}

export function opportunitiesAnswer(found: OpportunityRec[]): ChatAnswer {
  const src: ChatSource = { type: "opportunity", label: "Profile Builder: Browse everything", href: "/student/builder/browse" };
  if (!found.length) return not("I couldn't find a matching opportunity in Epicenter's database. Try Browse everything in Profile Builder with different filters, or ask your counsellor.", [src], [{ label: "Browse opportunities", href: "/student/builder/browse" }]);
  return {
    kind: "answer",
    text: `From Epicenter's database: ${found.map((o) => `${o.title} (${o.organiser}, ${o.type}, ${o.cost}). ${o.when}.`).join(" ")}`,
    sources: [src], suggestions: [{ label: "Add one to your plan?", href: "/student/builder/browse" }], records: found,
  };
}

// ---------- Help, guides and fixed replies ----------
export function helpAnswer(a: HelpArticle): ChatAnswer {
  return { kind: "help", text: a.body, sources: [help(a)], suggestions: a.link === "/student/ask" ? [] : [{ label: `Open ${a.title.replace(/^(Your|Browsing|Editing) /, "")}`, href: a.link }], records: [{ article: a.title, text: a.body }] };
}

export const GREETING: ChatAnswer = { kind: "help", text: "Hi! Ask me about your roadmap, deadlines, grades or shortlist, about a university in Epicenter's database, or how to do something in Epicenter.", sources: [], suggestions: [], records: [] };

export const THANKS: ChatAnswer = { kind: "help", text: "You're welcome. Ask me anything else about your roadmap, deadlines, grades, shortlist or a university.", sources: [], suggestions: [], records: [] };

export const UNKNOWN: ChatAnswer = not("I couldn't find that in your records or in Epicenter's guides, so I won't guess. Try asking about your deadlines, grades, roadmap, or a university by name. For anything else, your counsellor is the best person to ask.", [], [{ label: "Message your counsellor", href: "/student/notes" }]);

export const ESSAY_REFUSAL: ChatAnswer = {
  kind: "refusal",
  text: "I can't write essays, personal statements or papers, or any part of one. It has to be your own work. I can help you plan it: what a strong statement usually shows, how to pick a topic, and how to break the work into steps on your roadmap. Your counsellor can give feedback on a draft you've written.",
  sources: [{ type: "help", label: "Help: Working on your own personal statement", href: "/student/roadmap" }],
  suggestions: [{ label: "Plan it on your roadmap", href: "/student/roadmap" }],
  records: [],
};

export function limitAnswer(): ChatAnswer {
  return { kind: "limit", text: `You've used today's ${DAILY_LIMIT} questions. Demis resets at midnight, India time. Your counsellor can still help in the meantime.`, sources: [], suggestions: [{ label: "Message your counsellor", href: "/student/notes" }], records: [] };
}

/**
 * A supportive, fixed reply (Stage 17, Aarnav 17 Dec): give the student a route,
 * and nothing else. No AI, no diagnosis, no lecture, and nothing is flagged or
 * sent to the counsellor: the student chooses whether to reach out. The helpline
 * numbers and the school contact are shown again on the support card.
 * TODO(safeguarding-lead): review before pilot. Indus's safeguarding lead must
 * approve both texts (docs/DECISIONS_LOG.md, Stage 17).
 */
export function supportAnswer(level: SafetyLevel, counsellor: string | null): ChatAnswer {
  const who = counsellor ? `your counsellor, ${counsellor},` : "your counsellor";
  const text = level === "urgent"
    ? `I'm really glad you told me. What you've written sounds serious, and you deserve help from a person right now. Please reach out to ${who} or a trusted adult right now, such as a parent, relative or teacher. If you are in danger or might act on these thoughts, call 112 now. You can also call Tele-MANAS on 14416, free, any time. The school's support contact is below.`
    : `Thank you for telling me. That sounds like a lot to carry, and you don't have to carry it alone. It could really help to talk to ${who} or an adult you trust, such as a parent, relative or teacher. If it ever feels like too much, you can call Tele-MANAS on 14416, free, any time, or 112 in an emergency. The school's support contact is below.`;
  return { kind: "support", text, sources: [], suggestions: [{ label: "Message your counsellor", href: "/student/notes" }], records: [] };
}

// ---------- Scholarships and funding (Stage 17) ----------
// Eligibility first: a scheme is offered only when the student meets every
// criterion on record (checkScholarship). Unknown citizenship, income or
// residency becomes a question; schemes the student doesn't qualify for are
// counted, never offered. Every fact comes from a verified row with its source.
export interface FundingRec { facts: EligibilityFacts; scholarships: Scholarship[]; aid: Map<string, AidPolicy>; today: string }

export function fundingAnswer(u: Pick<UniversityRec, "id" | "name" | "country"> | null, f: FundingRec): ChatAnswer {
  const schemes = u ? schemesFor(u, f.scholarships) : f.scholarships;
  const checked = schemes.map((s) => ({ s, c: checkScholarship(f.facts, s, { today: f.today }) }));
  const ok = checked.filter((x) => x.c.ok);
  const open = checked.filter((x) => !x.c.ok && !x.c.failed.length);
  const out = checked.filter((x) => x.c.failed.length);
  const askKeys = [...new Set(open.flatMap((x) => x.c.ask))];
  const policy = u ? f.aid.get(u.id) ?? null : null;
  const where = u ? ` at ${u.name}` : "";
  const parts: string[] = [];
  const sources: ChatSource[] = [];
  const records: unknown[] = [];

  if (policy) {
    const facts = [
      policy.needBlindInternational === true ? "need-blind for international applicants" : policy.needBlindInternational === false ? "not need-blind for international applicants" : null,
      policy.meetsFullNeedInternational === true ? "meets full demonstrated need for international students" : null,
      policy.meetsFullNeedDomestic === true ? "meets full demonstrated need for US citizens and green card holders" : null,
    ].filter((x): x is string => Boolean(x));
    if (facts.length) { parts.push(`On record, ${u!.name} is ${list(facts)}.`); records.push(policy); if (policy.sourceUrl) sources.push({ type: "university", label: `${u!.name}: financial aid`, href: policy.sourceUrl }); }
  }
  if (!schemes.length) {
    parts.push(`Epicenter doesn't have verified scholarships${where} yet, so I won't guess. Your counsellor can help you look, and the university's own financial aid page is the place to check.`);
  } else {
    if (ok.length) {
      parts.push(`From what's on your profile, you meet every listed criterion for ${plural(ok.length, "scholarship")}${where}:`);
      for (const { s, c } of ok.slice(0, 5)) {
        parts.push(`${s.name} (${s.provider})${s.amountText ? `, ${s.amountText}` : ""}${s.deadlineText || s.deadline ? `, deadline ${s.deadlineText ?? fmt(s.deadline!)}` : ""}. You qualify because: ${c.because.join("; ").toLowerCase() || "it has no restrictions on record"}.`);
        sources.push({ type: "university", label: s.name, href: s.sourceUrl });
        records.push(s);
      }
      parts.push("Applying is still competitive: qualifying means you can apply, not that you'll receive it.");
    } else parts.push(`I couldn't confirm that you qualify for any of the ${plural(schemes.length, "scholarship")}${where} on record yet.`);
    if (askKeys.length) parts.push(`To check ${open.length} more, I'd need to know: ${askKeys.map((k) => FUNDING_QUESTIONS[k]).join(" ")} You can add this on My Profile.`);
    else if (open.length) parts.push(`${plural(open.length, "other scheme")} ${open.length === 1 ? "needs" : "need"} a counsellor to check, because something on record can't be confirmed automatically.`);
    if (out.length) parts.push(`${plural(out.length, "other scheme")} on record ${out.length === 1 ? "doesn't" : "don't"} match your profile, for example: ${out[0]!.c.failed[0]!.toLowerCase()}.`);
  }
  const suggestions: ChatSuggestion[] = [
    ...(askKeys.length ? [{ label: "Answer the funding questions", href: "/student/profile#funding" }] : []),
    { label: "See funding on your recommendations", href: "/student/universities" },
  ];
  return { kind: records.length ? "answer" : "not_found", text: parts.join(" "), sources: [...sources, SRC.profile], suggestions, records };
}
