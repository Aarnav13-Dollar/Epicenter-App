// Fresh demo caseload — one counsellor, three students, Indus International
// School Bangalore (IB Diploma), as of late November 2026.
//
// This is the EXECUTABLE seed. demo_fresh_caseload.sql in this directory is the
// same dataset expressed as SQL, for when you have a SQL path (Supabase
// dashboard editor, or the Supabase MCP's execute_sql). A service-role key
// gives PostgREST + Admin Auth + Storage but no SQL endpoint, hence this
// version. If you change the data, change both, or delete whichever you do not
// use rather than letting them drift.
//
// Accounts are created through Supabase Auth properly (auth.admin.createUser
// with email_confirm), not by inserting into auth.users, so they can really log
// in. The on_auth_user_created trigger fills public.users from user_metadata;
// this script verifies that rather than assuming it.
//
// NO SECRETS IN THIS FILE. Required environment:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   DEMO_PW_COUNSELLOR, DEMO_PW_STUDENT_A, DEMO_PW_STUDENT_B, DEMO_PW_STUDENT_C
//
// IDEMPOTENT: deletes existing @indusdemo.test auth users first, which cascades
// through public.users to every child row, then rebuilds.
//
// NO FAKED AI: nothing sets ai_cleaned or ai_extracted, and nothing is written
// to ai_action_log, student_signals, risk_flags, stalled_task_alerts or
// reassignment_snapshots. Every AI feature runs live in the demo.
//
// NO DANGLING STORAGE: tasks.evidence_url and documents are left to a separate
// Storage upload step — a row pointing at a missing object renders as a broken
// thumbnail, which is worse than no document.
//
// Usage: node packages/db/seed/demo_fresh_caseload.mjs

import { createClient } from "@supabase/supabase-js";

const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing required env var: ${k}`);
  return v;
};
const db = createClient(need("SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ok = (label, error) => { if (error) throw new Error(`${label}: ${error.message}`); };

const DOMAIN = "indusdemo.test"; // RFC 2606 reserved — never registrable
const ACCOUNTS = [
  { k: "C", email: `l.venkataraman@${DOMAIN}`,        name: "Lakshmi Venkataraman", role: "counsellor", pw: need("DEMO_PW_COUNSELLOR") },
  { k: "A", email: `aniruddh.kulkarni@${DOMAIN}`,     name: "Aniruddh Kulkarni",    role: "student",    pw: need("DEMO_PW_STUDENT_A") },
  { k: "B", email: `saanvi.krishnamurthy@${DOMAIN}`,  name: "Saanvi Krishnamurthy", role: "student",    pw: need("DEMO_PW_STUDENT_B") },
  { k: "D", email: `dhruv.nambiar@${DOMAIN}`,         name: "Dhruv Nambiar",        role: "student",    pw: need("DEMO_PW_STUDENT_C") },
];

const UNI = {
  LSE: "London School of Economics and Political Science",
  WARWICK: "The University of Warwick",
  EDINBURGH: "University of Edinburgh",
  MICHIGAN: "University of Michigan - Ann Arbor",
  BU: "Boston University",
  NUS: "National University of Singapore",
  IMPERIAL: "Imperial College London",
  UCL: "UCL",
  MANCHESTER: "The University of Manchester",
  BRISTOL: "University of Bristol",
  JHU: "Johns Hopkins University",
  WASHU: "Washington University in St. Louis",
  EMORY: "Emory University",
  CAMBRIDGE: "University of Cambridge",
  GATECH: "Georgia Institute of Technology",
  UIUC: "University of Illinois Urbana-Champaign",
  PURDUE: "Purdue University",
  CMU: "Carnegie Mellon University",
};

async function run() {
  // ---- 1. clean slate (this caseload only) -------------------------------
  let removed = 0;
  const removedIds = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    ok("listUsers", error);
    for (const u of data.users.filter((x) => (x.email ?? "").endsWith(`@${DOMAIN}`))) {
      const { error: e } = await db.auth.admin.deleteUser(u.id);
      ok(`deleteUser ${u.email}`, e);
      removedIds.push(u.id);
      removed++;
    }
    if (data.users.length < 200) break;
  }

  // ---- 2. accounts -------------------------------------------------------
  const id = {};
  for (const a of ACCOUNTS) {
    const { data, error } = await db.auth.admin.createUser({
      email: a.email, password: a.pw, email_confirm: true,
      user_metadata: { role: a.role, full_name: a.name },
    });
    ok(`createUser ${a.email}`, error);
    id[a.k] = data.user.id;
  }
  const { data: uRows, error: uErr } = await db
    .from("users").select("id, email, full_name, role").in("id", Object.values(id));
  ok("verify public.users", uErr);
  if (uRows.length !== 4) throw new Error(`trigger made ${uRows.length}/4 public.users rows`);
  for (const r of uRows) {
    const want = ACCOUNTS.find((a) => a.email === r.email);
    if (!want || r.role !== want.role || r.full_name !== want.name) {
      throw new Error(`public.users mismatch for ${r.email}: role=${r.role} name=${r.full_name}`);
    }
  }

  // ---- 3. universities must already exist (migrations 0014/0015) ---------
  const names = [...new Set(Object.values(UNI))];
  const { data: uniRows, error: uniErr } = await db
    .from("universities").select("name, country").in("name", names);
  ok("load universities", uniErr);
  const country = new Map(uniRows.map((u) => [u.name, u.country]));
  const missingUni = names.filter((n) => !country.has(n));
  if (missingUni.length) throw new Error(`Not in public.universities: ${missingUni.join(", ")}`);

  return { removed, removedIds, id, country };
}

// =========================================================== profile data

// Subject strings must match apps/web/lib/ib-subjects.ts exactly
// ("<Subject> HL|SL") or the IB subject-group selector cannot parse them back.
// Each set below is a legal IB Diploma combination: three HL, three SL, with
// the sixth taken as a second group 3/4 subject in place of an arts subject.
const PROFILES = {
  A: {
    grade: 11,
    subjects: ["Language A: Language and Literature SL", "French ab initio SL", "Economics HL",
               "History HL", "Mathematics: Analysis and Approaches HL",
               "Environmental Systems and Societies SL"],
    age: 16,
    intended_major: "Economics",
    hobbies: ["Debate", "Basketball", "Carnatic violin"],
    extracurriculars: [
      { activity: "Bangalore Youth Model UN", role: "Delegate", duration: "2 yrs" },
      { activity: "Varsity basketball", role: "Shooting guard", duration: "2 yrs" },
      { activity: "Weekend maths tutoring at a Whitefield government school (CAS)", role: "Volunteer tutor", duration: "1 yr" },
    ],
    preferred_countries: ["United Kingdom", "United States", "Singapore"],
    career_interest: "Public policy / economic research",
    test_scores: { PSAT: 1380 },
    onboarding_completed_at: "2026-09-20T11:40:00+05:30",
  },
  B: {
    grade: 12,
    subjects: ["Language A: Language and Literature SL", "Spanish ab initio SL", "Psychology SL",
               "Biology HL", "Chemistry HL", "Mathematics: Analysis and Approaches HL"],
    age: 17,
    intended_major: "Biochemistry",
    hobbies: ["Bharatanatyam", "Baking", "Science journalism"],
    extracurriculars: [
      { activity: "NCBS Bangalore summer research attachment", role: "Student intern", duration: "6 weeks" },
      { activity: "Bharatanatyam (Kalakshetra syllabus)", role: "Arangetram completed 2025", duration: "9 yrs" },
      { activity: "School science magazine Helix", role: "Editor", duration: "2 yrs" },
    ],
    preferred_countries: ["United Kingdom", "United States"],
    career_interest: "Biomedical research",
    test_scores: { SAT: 1520, "IB Predicted": 41 },
    onboarding_completed_at: "2026-08-10T09:15:00+05:30",
  },
  D: {
    grade: 12,
    subjects: ["Language A: Language and Literature SL", "French ab initio SL", "Economics SL",
               "Physics HL", "Computer Science HL", "Mathematics: Analysis and Approaches HL"],
    age: 18,
    intended_major: "Computer Science",
    hobbies: ["Competitive programming", "Football", "Linux tinkering"],
    extracurriculars: [
      { activity: "Regional collegiate-style programming contest", role: "Team captain, 3rd place South Zone 2026", duration: "2 yrs" },
      { activity: "Indus Robotics (FTC)", role: "Software lead", duration: "3 yrs" },
      { activity: "Open-source contributor, Python tooling", role: "Contributor, 40+ merged pull requests", duration: "2 yrs" },
    ],
    preferred_countries: ["United Kingdom", "United States"],
    career_interest: "Software engineering / systems research",
    test_scores: { SAT: 1560, "IB Predicted": 43 },
    onboarding_completed_at: "2026-08-08T10:05:00+05:30",
  },
};

const PRIORITIES = {
  A: { top_priority: "An economics course with real quantitative depth, not just essays",
       location_pref: "A big city — I want somewhere I can actually get internships",
       financial_aid_needed: true,
       culture_pref: "Collaborative and busy, lots of societies, not cut-throat" },
  B: { top_priority: "Lab time from first year, not just third year",
       location_pref: "UK first; US only if the financial aid works out",
       financial_aid_needed: true,
       culture_pref: "Research-heavy with a small cohort" },
  D: { top_priority: "Theory-strong computer science with systems options later on",
       location_pref: "Either country — honestly it comes down to funding",
       financial_aid_needed: true,
       culture_pref: "Competitive but collegial" },
};

const CASELOAD_SINCE = { A: "2026-09-18T09:00:00+05:30", B: "2026-08-05T09:00:00+05:30", D: "2026-08-05T09:00:00+05:30" };

// ======================================================== shortlist entries
// Deadlines follow the real cycle each student is in: Aniruddh is Grade 11
// (2028 entry), Saanvi and Dhruv are Grade 12 (2027 entry).
const SHORTLIST = [
  // Aniruddh — early exploratory list; only the two Lakshmi has a view on are categorised.
  { s: "A", uni: UNI.LSE,       course: "Economics", deadline: "2028-01-14", category: "reach",  status: "approved",        by: "counsellor" },
  { s: "A", uni: UNI.WARWICK,   course: "Economics", deadline: "2028-01-14", category: "target", status: "approved",        by: "counsellor" },
  { s: "A", uni: UNI.EDINBURGH, course: "Economics", deadline: "2028-01-14", category: null,     status: "suggested",       by: "counsellor" },
  { s: "A", uni: UNI.MICHIGAN,  course: "Economics", deadline: "2028-02-01", category: null,     status: "suggested",       by: "counsellor" },
  { s: "A", uni: UNI.BU,        course: "Economics", deadline: "2028-01-04", category: null,     status: "suggested",       by: "counsellor" },
  { s: "A", uni: UNI.NUS,       course: "Economics", deadline: "2028-03-31", category: null,     status: "awaiting_review", by: "student",
    note: "My cousin is at NUS and says the econ course is really quantitative. It is also much closer to home, which my parents would prefer." },

  // Saanvi — finalised before the October UCAS submission.
  { s: "B", uni: UNI.IMPERIAL,   course: "Biochemistry",                    deadline: "2027-01-14", category: "reach",  status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.UCL,        course: "Biochemistry",                    deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.EDINBURGH,  course: "Biological Sciences",             deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.MANCHESTER, course: "Biochemistry",                    deadline: "2027-01-14", category: "safety", status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.BRISTOL,    course: "Biochemistry",                    deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.JHU,        course: "Molecular and Cellular Biology",  deadline: "2027-01-03", category: "reach",  status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.WASHU,      course: "Biochemistry",                    deadline: "2027-01-02", category: "reach",  status: "approved", by: "student",
    note: "I read about their Beyond Boundaries programme and it looks like exactly the kind of cross-disciplinary start I want." },
  { s: "B", uni: UNI.MICHIGAN,   course: "Biochemistry",                    deadline: "2027-02-01", category: "target", status: "approved", by: "counsellor" },
  { s: "B", uni: UNI.EMORY,      course: "Chemistry",                       deadline: "2027-01-01", category: "target", status: "approved", by: "counsellor" },

  // Dhruv — list closed in September, everything now submitted.
  { s: "D", uni: UNI.CAMBRIDGE, course: "Computer Science", deadline: "2026-10-15", category: "reach",  status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.IMPERIAL,  course: "Computing",        deadline: "2027-01-14", category: "reach",  status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.UCL,       course: "Computer Science", deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.EDINBURGH, course: "Computer Science", deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.WARWICK,   course: "Computer Science", deadline: "2027-01-14", category: "target", status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.CMU,       course: "Computer Science", deadline: "2026-11-01", category: "reach",  status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.MICHIGAN,  course: "Computer Science", deadline: "2026-11-01", category: "target", status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.GATECH,    course: "Computer Science", deadline: "2027-01-04", category: "target", status: "approved", by: "counsellor" },
  { s: "D", uni: UNI.UIUC,      course: "Computer Science", deadline: "2027-01-05", category: "target", status: "approved", by: "student",
    note: "Their systems research comes up constantly when I read about operating systems. I would really like to keep it on the list." },
  { s: "D", uni: UNI.PURDUE,    course: "Computer Science", deadline: "2027-01-15", category: "safety", status: "approved", by: "counsellor" },
];

// ============================================================ applications
// Aniruddh has none — Grade 11, nothing converted yet.
const APPLICATIONS = [
  { s: "B", uni: UNI.IMPERIAL,   status: "submitted" },
  { s: "B", uni: UNI.UCL,        status: "submitted" },
  { s: "B", uni: UNI.EDINBURGH,  status: "submitted" },
  { s: "B", uni: UNI.MANCHESTER, status: "submitted" },
  { s: "B", uni: UNI.BRISTOL,    status: "submitted" },
  { s: "B", uni: UNI.JHU,        status: "preparing" },
  { s: "B", uni: UNI.WASHU,      status: "preparing" },
  { s: "B", uni: UNI.MICHIGAN,   status: "preparing" },
  { s: "B", uni: UNI.EMORY,      status: "preparing" },

  { s: "D", uni: UNI.CAMBRIDGE, status: "interview_requested" },
  { s: "D", uni: UNI.IMPERIAL,  status: "submitted" },
  { s: "D", uni: UNI.UCL,       status: "submitted" },
  { s: "D", uni: UNI.EDINBURGH, status: "offer_received",
    offer_conditions: "38 points overall, with 666 at Higher Level including a 6 in Mathematics: Analysis and Approaches HL." },
  { s: "D", uni: UNI.WARWICK,   status: "submitted" },
  { s: "D", uni: UNI.CMU,       status: "submitted" },
  { s: "D", uni: UNI.MICHIGAN,  status: "submitted" },
  { s: "D", uni: UNI.GATECH,    status: "submitted" },
  { s: "D", uni: UNI.UIUC,      status: "submitted" },
  { s: "D", uni: UNI.PURDUE,    status: "submitted" },
];

// ==================================================== application requirements
// Tick-then-confirm (CLAUDE.md §4): every 'complete' row carries submitted_at
// plus a real confirmed_by/confirmed_at, so nothing reached complete without a
// counsellor confirming it. ai_extracted is false throughout.
const C = (title, type, sub, conf) => ({ title, type, status: "complete", submitted_at: sub, confirmed_at: conf });

const UCAS_SET_B = [
  C("UCAS personal statement", "essay", "2026-10-05T18:30:00+05:30", "2026-10-09T11:00:00+05:30"),
  C("Academic reference", "recommendation", "2026-10-08T10:00:00+05:30", "2026-10-09T11:05:00+05:30"),
  C("Predicted IB grades submitted", "form", "2026-10-09T09:30:00+05:30", "2026-10-09T11:10:00+05:30"),
];
const UCAS_SET_D = [
  C("UCAS personal statement", "essay", "2026-10-08T17:00:00+05:30", "2026-10-09T10:00:00+05:30"),
  C("Academic reference", "recommendation", "2026-10-09T09:00:00+05:30", "2026-10-10T09:20:00+05:30"),
  C("Predicted IB grades submitted", "form", "2026-10-14T12:00:00+05:30", "2026-10-14T16:00:00+05:30"),
];
const COMMONAPP_SET_D = [
  C("Common App personal essay", "essay", "2026-10-26T22:00:00+05:30", "2026-10-28T09:30:00+05:30"),
  C("Official transcript", "transcript", "2026-10-19T10:00:00+05:30", "2026-10-20T09:00:00+05:30"),
  C("Counsellor recommendation", "recommendation", "2026-10-19T10:10:00+05:30", "2026-10-20T09:05:00+05:30"),
  C("HL Mathematics teacher recommendation", "recommendation", "2026-10-21T11:00:00+05:30", "2026-10-22T09:10:00+05:30"),
];

const REQUIREMENTS = [
  // Saanvi — UCAS choices, all confirmed before the 12 October submission.
  ...[UNI.IMPERIAL, UNI.UCL, UNI.EDINBURGH, UNI.MANCHESTER, UNI.BRISTOL]
      .flatMap((uni) => UCAS_SET_B.map((r) => ({ s: "B", uni, ...r }))),

  // Saanvi — US applications: the live, half-finished part of her file.
  { s: "B", uni: UNI.JHU, title: "Common App personal essay", type: "essay", status: "submitted_awaiting_confirmation", submitted_at: "2026-11-18T21:40:00+05:30" },
  { s: "B", uni: UNI.JHU, title: "Johns Hopkins supplemental essay", type: "essay", status: "needs_revision", submitted_at: "2026-11-16T20:10:00+05:30" },
  { s: "B", uni: UNI.JHU, ...C("Official transcript", "transcript", "2026-11-13T10:00:00+05:30", "2026-11-14T09:30:00+05:30") },
  { s: "B", uni: UNI.JHU, ...C("Counsellor recommendation", "recommendation", "2026-11-13T10:05:00+05:30", "2026-11-14T09:32:00+05:30") },
  { s: "B", uni: UNI.JHU, title: "HL Biology teacher recommendation", type: "recommendation", status: "awaiting_student" },

  { s: "B", uni: UNI.WASHU, title: "WashU supplemental essay", type: "essay", status: "awaiting_student" },
  { s: "B", uni: UNI.WASHU, ...C("Official transcript", "transcript", "2026-11-13T10:00:00+05:30", "2026-11-14T09:34:00+05:30") },
  { s: "B", uni: UNI.WASHU, ...C("Counsellor recommendation", "recommendation", "2026-11-13T10:05:00+05:30", "2026-11-14T09:36:00+05:30") },

  { s: "B", uni: UNI.MICHIGAN, title: "Michigan community essay", type: "essay", status: "submitted_awaiting_confirmation", submitted_at: "2026-11-21T19:15:00+05:30" },
  { s: "B", uni: UNI.MICHIGAN, ...C("Official transcript", "transcript", "2026-11-13T10:00:00+05:30", "2026-11-14T09:38:00+05:30") },

  { s: "B", uni: UNI.EMORY, title: "Emory supplemental essays", type: "essay", status: "awaiting_student" },
  { s: "B", uni: UNI.EMORY, ...C("Official transcript", "transcript", "2026-11-13T10:00:00+05:30", "2026-11-14T09:40:00+05:30") },
  { s: "B", uni: UNI.EMORY, title: "CSS Profile for financial aid", type: "form", status: "awaiting_student" },

  // Dhruv — Cambridge carries the Cambridge-specific steps on top of UCAS.
  { s: "D", uni: UNI.CAMBRIDGE, ...UCAS_SET_D[0] },
  { s: "D", uni: UNI.CAMBRIDGE, ...UCAS_SET_D[1] },
  { s: "D", uni: UNI.CAMBRIDGE, ...C("UCAS application submitted", "form", "2026-10-14T12:00:00+05:30", "2026-10-14T16:00:00+05:30") },
  { s: "D", uni: UNI.CAMBRIDGE, ...C("My Cambridge Application (SAQ)", "form", "2026-10-20T18:00:00+05:30", "2026-10-21T09:15:00+05:30") },
  { s: "D", uni: UNI.CAMBRIDGE, ...C("Cambridge TMUA admissions test", "other", "2026-10-22T13:00:00+05:30", "2026-10-23T09:00:00+05:30") },

  // Dhruv — other four UCAS choices.
  ...[UNI.IMPERIAL, UNI.UCL, UNI.EDINBURGH, UNI.WARWICK]
      .flatMap((uni) => UCAS_SET_D.map((r) => ({ s: "D", uni, ...r }))),

  // Dhruv — five US applications share the Common App set.
  ...[UNI.CMU, UNI.MICHIGAN, UNI.GATECH, UNI.UIUC, UNI.PURDUE]
      .flatMap((uni) => COMMONAPP_SET_D.map((r) => ({ s: "D", uni, ...r }))),

  // Carnegie Mellon's own supplements, on top of the shared set.
  { s: "D", uni: UNI.CMU, ...C("Carnegie Mellon supplemental essays", "essay", "2026-10-29T20:00:00+05:30", "2026-10-30T09:00:00+05:30") },
  { s: "D", uni: UNI.CMU, ...C("Early Decision agreement", "form", "2026-10-30T10:00:00+05:30", "2026-10-30T11:00:00+05:30") },
];

// ========================================================= roadmap + tasks
const MILESTONES = [
  { s: "A", title: "Grade 11 — Getting Started" },
  { s: "B", title: "Grade 12 — UCAS" },
  { s: "B", title: "Grade 12 — US Regular Decision" },
  { s: "D", title: "Grade 12 — Submitted" },
  { s: "D", title: "Grade 12 — Interviews & Decisions" },
];

// complete      -> pending_review_at < confirmed_at, confirmed_by set
// pending_review -> pending_review_at set, confirmed_by null
// in_progress / not_started -> neither
// evidence_url stays null everywhere (see header); evidence_comment carries
// what the student said when submitting.
const TASKS = [
  // Aniruddh — mostly still to do.
  { s: "A", m: "Grade 11 — Getting Started", title: "Finish your Epicenter profile and onboarding", cat: "documents_admin", status: "complete", due: "2026-09-25",
    comment: "Done — added my Model UN and basketball details.", pending: "2026-09-20T11:45:00+05:30", confirmed: "2026-09-22T09:30:00+05:30" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Build a first exploratory list of 6-8 universities", cat: "other", status: "pending_review", due: "2026-11-21",
    comment: "Added six, including NUS which I put forward myself. Not sure about the US ones yet.", pending: "2026-11-20T22:10:00+05:30" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Write a one-page note on why Economics", cat: "essay", status: "in_progress", due: "2026-12-12" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Register for the March 2027 SAT", cat: "testing", status: "not_started", due: "2027-01-15" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Research three summer programmes in economics or public policy", cat: "ec", status: "not_started", due: "2027-01-30" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Book a subject-choice review before the HL History decision", cat: "documents_admin", status: "not_started", due: "2026-12-05" },
  { s: "A", m: "Grade 11 — Getting Started", title: "Collect Term 1 report to set a predicted-grade baseline", cat: "academic", status: "not_started", due: "2026-12-18", assignee: "counsellor" },

  // Saanvi — UCAS done, US mid-flight.
  { s: "B", m: "Grade 12 — UCAS", title: "Finalise the UCAS personal statement", cat: "essay", status: "complete", due: "2026-10-06",
    comment: "Fifth draft. Cut the intro right down like we discussed.", pending: "2026-10-05T18:35:00+05:30", confirmed: "2026-10-09T11:00:00+05:30" },
  { s: "B", m: "Grade 12 — UCAS", title: "Ask Dr Rao for the academic reference", cat: "documents_admin", status: "complete", due: "2026-09-25",
    comment: "He has agreed and submitted it.", pending: "2026-09-22T16:00:00+05:30", confirmed: "2026-09-23T09:40:00+05:30" },
  { s: "B", m: "Grade 12 — UCAS", title: "Submit the UCAS application", cat: "documents_admin", status: "complete", due: "2026-10-15",
    comment: "Submitted all five choices.", pending: "2026-10-12T15:20:00+05:30", confirmed: "2026-10-13T09:10:00+05:30" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Draft the Common App personal essay", cat: "essay", status: "pending_review", due: "2026-11-20",
    comment: "Fourth draft. I rewrote the opening around the NCBS placement instead of the dance.", pending: "2026-11-18T21:45:00+05:30" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Ask Ms Dsouza (HL Biology) for a US recommendation", cat: "documents_admin", status: "pending_review", due: "2026-11-22",
    comment: "Asked her on Friday, she said yes. Waiting on the upload.", pending: "2026-11-21T11:30:00+05:30" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Rewrite the Johns Hopkins supplement", cat: "essay", status: "in_progress", due: "2026-12-05" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Write the WashU and Emory supplements", cat: "essay", status: "not_started", due: "2026-12-18" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Submit the CSS Profile for US financial aid", cat: "documents_admin", status: "not_started", due: "2026-12-31" },
  { s: "B", m: "Grade 12 — US Regular Decision", title: "Hold HL Chemistry at 6 or above through the mocks", cat: "academic", status: "in_progress", due: "2027-01-23" },

  // Dhruv — nearly all done; what is left is waiting.
  { s: "D", m: "Grade 12 — Submitted", title: "Submit UCAS by the 15 October deadline", cat: "documents_admin", status: "complete", due: "2026-10-15",
    comment: "Submitted on the 14th. All five in.", pending: "2026-10-14T12:05:00+05:30", confirmed: "2026-10-14T16:00:00+05:30" },
  { s: "D", m: "Grade 12 — Submitted", title: "Complete the My Cambridge Application (SAQ)", cat: "documents_admin", status: "complete", due: "2026-10-22",
    comment: "Submitted.", pending: "2026-10-20T18:05:00+05:30", confirmed: "2026-10-21T09:15:00+05:30" },
  { s: "D", m: "Grade 12 — Submitted", title: "Sit the Cambridge TMUA", cat: "testing", status: "complete", due: "2026-10-22",
    comment: "Sat it on the 22nd. Paper 2 was rough but I finished.", pending: "2026-10-22T13:10:00+05:30", confirmed: "2026-10-23T09:00:00+05:30" },
  { s: "D", m: "Grade 12 — Submitted", title: "Submit the Carnegie Mellon Early Decision application", cat: "documents_admin", status: "complete", due: "2026-11-01",
    comment: "In, with the ED agreement signed.", pending: "2026-10-30T10:05:00+05:30", confirmed: "2026-10-31T09:20:00+05:30" },
  { s: "D", m: "Grade 12 — Submitted", title: "Submit the Michigan Early Action application", cat: "documents_admin", status: "complete", due: "2026-11-01",
    comment: "Submitted the same evening as CMU.", pending: "2026-10-30T21:40:00+05:30", confirmed: "2026-10-31T09:22:00+05:30" },
  { s: "D", m: "Grade 12 — Submitted", title: "Submit the remaining US applications (Georgia Tech, UIUC, Purdue)", cat: "documents_admin", status: "complete", due: "2026-12-15",
    comment: "All three in early — I would rather not be doing this in January.", pending: "2026-11-15T19:30:00+05:30", confirmed: "2026-11-16T09:15:00+05:30" },
  { s: "D", m: "Grade 12 — Interviews & Decisions", title: "Prepare for the Cambridge Computer Science interview (9 December)", cat: "academic", status: "in_progress", due: "2026-12-08" },
  { s: "D", m: "Grade 12 — Interviews & Decisions", title: "Submit the CSS Profile for US financial aid", cat: "documents_admin", status: "not_started", due: "2026-12-31" },
  { s: "D", m: "Grade 12 — Interviews & Decisions", title: "Hold HL Mathematics AA at 7 for the Edinburgh condition", cat: "academic", status: "in_progress", due: "2027-05-01" },
  { s: "D", m: "Grade 12 — Interviews & Decisions", title: "Decide on the Edinburgh offer once Cambridge and CMU respond", cat: "other", status: "not_started", due: "2027-01-31" },
];

// ==================================================================== notes
// A mix of shared (student-visible) and private (counsellor-only, enforced by
// RLS). ai_cleaned is false on every row, so none of these carry the
// .ai-badge and AI clean-up can be demonstrated live. raw_text is set equal to
// final_text, which is exactly what createNote() stores when no clean-up ran.
const N = (s, vis, type, at, text, author = "C") =>
  ({ s, vis, type, at, text, author });

const NOTES = [
  // ---- Aniruddh
  N("A", "shared", "meeting", "2026-09-24T10:30:00+05:30",
    "First proper sit-down. Aniruddh is set on Economics and can articulate why, which is further along than most of Grade 11. Strong on the quantitative side (HL Maths AA, HL Econ) and his HL History is a genuine asset for the UK personal statement later. Agreed next steps: build an exploratory list of six to eight, start a one-page note on why Economics, and look at the March SAT rather than rushing a December sitting."),
  N("A", "private", "meeting", "2026-09-24T11:15:00+05:30",
    "Family context to keep in mind. Father is an engineer and was fairly direct that he sees Economics as a softer option; he raised Computer Science twice unprompted. Aniruddh went quiet when it came up. Do not push the US list hard in front of the parents yet — cost will be the real objection and we have no aid picture. Revisit after the Term 1 report, and handle the subject-choice conversation with him alone first."),
  N("A", "shared", "meeting", "2026-11-10T14:00:00+05:30",
    "Went through the exploratory list. LSE is a reach on current evidence and he knows it, which is fine to keep as a stretch. Warwick looks like the realistic target and the course structure suits him. Edinburgh, Michigan and Boston University stay on for now, uncategorised, until we see Term 1. He added NUS himself and made a sensible case for it. Nothing to convert into an application yet — that is a Grade 12 conversation."),

  // ---- Saanvi
  N("B", "shared", "meeting", "2026-08-12T09:30:00+05:30",
    "Grade 12 kickoff. Predicted 41 with HL Bio, HL Chem and HL Maths AA, which keeps every UK biochemistry course on the table including Imperial. Plan agreed: UCAS first and properly, submitted well before Christmas, then turn to the US Regular Decision set over the winter break. Saanvi wants lab exposure early, so course structure matters more than ranking here."),
  N("B", "shared", "meeting", "2026-09-21T15:00:00+05:30",
    "Personal statement session. The NCBS attachment is the strongest thing she has and it was buried in paragraph four. Restructured so it opens there. Cut the Bharatanatyam paragraph down to two lines — it shows commitment but it is not what a biochemistry admissions tutor is reading for. She is redrafting by the weekend."),
  N("B", "private", "meeting", "2026-09-21T16:10:00+05:30",
    "Parents came in for the second half and the disagreement is real. Mother wants Medicine in the UK and has clearly been researching it; Saanvi does not want clinical work and said so, carefully. She is managing the pressure well but it is costing her. Watch the workload: she is carrying three HLs, a redraft cycle and the US supplements. If anything slips, slip the Emory application rather than the essays."),
  N("B", "shared", "meeting", "2026-10-09T11:30:00+05:30",
    "Final UCAS read-through. Statement is done and reads as hers. Reference in from Dr Rao, predicted grades attached. Submitting all five on Monday: Imperial, UCL, Edinburgh, Manchester, Bristol. Manchester is the genuine safety and she is comfortable with that."),
  N("B", "shared", "student_update", "2026-10-12T17:00:00+05:30",
    "Submitted UCAS today, all five choices went in. Starting on the Common App essay this week. I think I want to lead with the NCBS lab placement there too, but written differently so it is not just the personal statement again.", "B"),
  N("B", "shared", "meeting", "2026-11-10T16:00:00+05:30",
    "US planning session. Four Regular Decision applications: Hopkins, WashU, Michigan, Emory. Transcript and my recommendation are already in for all four. Priorities in order: finish the Common App essay, rewrite the Hopkins supplement, then WashU and Emory over the break. CSS Profile before the end of December — she needs aid, so that cannot slide."),
  N("B", "private", "meeting", "2026-11-17T09:20:00+05:30",
    "Sent the Hopkins supplement back for a rewrite. It is competent but it is a list of achievements, not an answer to the question — and it reuses two sentences from the UCAS statement almost verbatim, which I have flagged to her as an academic-integrity point as much as a quality one. She took it fine. Mocks start in January, so the realistic window for the remaining supplements is the December break."),

  // ---- Dhruv
  N("D", "shared", "meeting", "2026-08-11T10:00:00+05:30",
    "Grade 12 kickoff. Predicted 43 with HL Maths AA, HL Physics and HL Computer Science, SAT 1560. Cambridge is a genuine reach rather than a fantasy, so we plan around the 15 October deadline and the TMUA from the start. US side: Carnegie Mellon as the Early Decision, Michigan Early Action, then a Regular Decision set. Agreed to front-load everything to October so December is free for interviews."),
  N("D", "shared", "meeting", "2026-09-14T14:30:00+05:30",
    "Cambridge strategy. Personal statement is almost entirely about the systems work and the open-source contributions, which is the right call for a CS course — it reads like someone who programmes rather than someone who likes the idea of programming. TMUA booked for 22 October. Practice set agreed: two past papers a week until then, Paper 2 weighted."),
  N("D", "shared", "meeting", "2026-10-07T11:00:00+05:30",
    "Pre-submission check. All five UCAS choices confirmed: Cambridge, Imperial, UCL, Edinburgh, Warwick. Reference in, SAQ ready to file after submission. Submitting on the 14th rather than the 15th so there is a day of slack."),
  N("D", "shared", "meeting", "2026-10-30T09:30:00+05:30",
    "Carnegie Mellon ED and Michigan EA both ready. Common App essay is strong — the one about debugging his own robotics code for three weeks and what it taught him about being wrong. Supplements done. Both go in tomorrow, 30 October, ahead of the 1 November deadline."),
  N("D", "private", "meeting", "2026-10-30T10:30:00+05:30",
    "Finances are the real constraint and he knows it. Carnegie Mellon at full cost is not happening; if the ED comes through without substantial aid the family is in a difficult position, and ED is binding. I have been explicit with him that the financial-aid conversation happens before any acceptance, and that a binding ED with no aid is a situation we plan for now rather than in December. Parents are supportive but stretched. The UK route is the affordable one and Edinburgh is already a real option."),
  N("D", "shared", "student_update", "2026-11-18T18:30:00+05:30",
    "Got the Edinburgh conditional offer today. 38 points with 666 at HL including a 6 in Maths AA. My predicted is 43 so it should be fine, but I did not expect to hear this early.", "D"),
  N("D", "shared", "meeting", "2026-11-19T15:00:00+05:30",
    "Two things. Edinburgh conditional offer is in — 38 overall, 666 at HL with a 6 in Maths AA, comfortably inside his predicted. That is a real safety net now and it changes the tone of the whole process. Second, Cambridge interview invitation arrived: 9 December. Prep plan agreed — supervision-style problems out loud, not silent practice, and he needs to get comfortable saying that he does not know but here is how he would approach it. Three mock sessions before the 8th."),
  N("D", "private", "meeting", "2026-11-19T16:00:00+05:30",
    "He is more anxious about the interview than he is letting on — asked twice whether a bad interview would undo the application. Reassure but do not over-reassure; he responds to being given something concrete to do. Also worth noting he is now holding an Edinburgh offer, a binding CMU ED decision due mid-December and a Cambridge interview in the same fortnight. If the ED comes back as an admit without aid, that conversation needs to happen with both parents in the room, not over email."),
];

// ================================================================= calendar
// Times are IST. Past meetings are real weekdays; each student has exactly one
// upcoming meeting (25, 26, 27 November). google_synced false — no Google
// account is connected in this dataset.
const EVENTS = [
  { s: "A", title: "Intro meeting — Aniruddh Kulkarni", start: "2026-09-24T10:30:00+05:30", mins: 45 },
  { s: "A", title: "Shortlist exploration — Aniruddh Kulkarni", start: "2026-11-10T14:00:00+05:30", mins: 45 },
  { s: "A", title: "Subject choice and SAT timing — Aniruddh Kulkarni", start: "2026-11-27T10:30:00+05:30", mins: 45 },

  { s: "B", title: "Grade 12 kickoff — Saanvi Krishnamurthy", start: "2026-08-12T09:30:00+05:30", mins: 45 },
  { s: "B", title: "Personal statement workshop — Saanvi Krishnamurthy", start: "2026-09-21T15:00:00+05:30", mins: 90 },
  { s: "B", title: "UCAS final read-through — Saanvi Krishnamurthy", start: "2026-10-09T11:30:00+05:30", mins: 45 },
  { s: "B", title: "US Regular Decision planning — Saanvi Krishnamurthy", start: "2026-11-10T16:00:00+05:30", mins: 45 },
  { s: "B", title: "Supplement review before the December break — Saanvi Krishnamurthy", start: "2026-11-26T14:00:00+05:30", mins: 45 },

  { s: "D", title: "Grade 12 kickoff — Dhruv Nambiar", start: "2026-08-11T10:00:00+05:30", mins: 45 },
  { s: "D", title: "Cambridge strategy and TMUA plan — Dhruv Nambiar", start: "2026-09-14T14:30:00+05:30", mins: 45 },
  { s: "D", title: "UCAS pre-submission check — Dhruv Nambiar", start: "2026-10-07T11:00:00+05:30", mins: 45 },
  { s: "D", title: "Carnegie Mellon ED and Michigan EA final check — Dhruv Nambiar", start: "2026-10-30T09:30:00+05:30", mins: 60 },
  { s: "D", title: "Edinburgh offer and interview prep — Dhruv Nambiar", start: "2026-11-19T15:00:00+05:30", mins: 60 },
  { s: "D", title: "Cambridge interview mock 1 — Dhruv Nambiar", start: "2026-11-25T11:00:00+05:30", mins: 60 },
];

// ============================================================ notifications
// Types and title phrasing match what lib/notifications.ts itself writes at
// the three real event points, so seeded rows look like app-created rows.
const NOTIFICATIONS = [
  { s: "A", type: "meeting", title: "Your counsellor scheduled a meeting: Subject choice and SAT timing",
    body: "Friday 27 November, 10:30 am with Lakshmi Venkataraman.", cta: ["View calendar", "/student/calendar"], at: "2026-11-20T09:05:00+05:30" },
  { s: "A", type: "task_assigned", title: "New task: Research three summer programmes in economics or public policy",
    body: "Due 30 January 2027.", cta: ["View roadmap", "/student/roadmap"], at: "2026-11-10T14:50:00+05:30" },
  { s: "A", type: "task_assigned", title: "New task: Write a one-page note on why Economics",
    body: "Due 12 December 2026.", cta: ["View roadmap", "/student/roadmap"], at: "2026-09-24T11:30:00+05:30", read: "2026-11-11T07:30:00+05:30" },

  { s: "B", type: "meeting", title: "Your counsellor scheduled a meeting: Supplement review before the December break",
    body: "Thursday 26 November, 2:00 pm with Lakshmi Venkataraman.", cta: ["View calendar", "/student/calendar"], at: "2026-11-20T09:10:00+05:30" },
  { s: "B", type: "task_assigned", title: "New task: Rewrite the Johns Hopkins supplement",
    body: "Due 5 December 2026.", cta: ["View roadmap", "/student/roadmap"], at: "2026-11-17T09:25:00+05:30" },
  { s: "B", type: "task_assigned", title: "New task: Submit the CSS Profile for US financial aid",
    body: "Due 31 December 2026.", cta: ["View roadmap", "/student/roadmap"], at: "2026-11-10T16:40:00+05:30", read: "2026-11-11T08:00:00+05:30" },

  { s: "D", type: "meeting", title: "Your counsellor scheduled a meeting: Cambridge interview mock 1",
    body: "Wednesday 25 November, 11:00 am with Lakshmi Venkataraman.", cta: ["View calendar", "/student/calendar"], at: "2026-11-19T16:10:00+05:30" },
  { s: "D", type: "task_assigned", title: "New task: Prepare for the Cambridge Computer Science interview (9 December)",
    body: "Due 8 December 2026.", cta: ["View roadmap", "/student/roadmap"], at: "2026-11-19T16:05:00+05:30" },
  { s: "D", type: "task_assigned", title: "New task: Decide on the Edinburgh offer once Cambridge and CMU respond",
    body: "Due 31 January 2027.", cta: ["View roadmap", "/student/roadmap"], at: "2026-11-19T16:08:00+05:30", read: "2026-11-20T07:15:00+05:30" },
];

// ================================================================= storage
// Real Storage objects, so evidence thumbnails and the Documents tab show
// actual files rather than broken links. Bytes are embedded rather than read
// from disk so this script has no fixture dependency: a 96x72 PNG (off-white
// page with an Epicenter-yellow header) and a minimal valid one-page PDF.
// The filename carries the meaning; the PDF body is placeholder content.
//
// Path conventions are the app's own:
//   evidence/<student_id>/<task_id>/<file>   (lib/actions/student-roadmap.ts)
//   documents/<owner_id>/<file>              (migration 0009)
const PNG_BYTES = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAGAAAABICAIAAACGBWc0AAAAoElEQVR42u3XuQ2AMBAEQNN/GSSIKiiCyKIFl2AJUgKcoTvBrLaCCe4pbZt00IIAECBAgAABAgRIAQECBCgd0FH3Lg+5cAABAgQIECBA/wNal/l7BQQoD5AAAgQIkDsobkMBAhQLJIAAAQLkDsq9+wABeg9IAAECBMgdFPepAwJkBhnSgAABAgQIECBAgAABAgRIAAECBAgQIECA5Aakg56EX/huYtv1vwAAAABJRU5ErkJggg==", "base64");
const PDF_BYTES = Buffer.from("JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTMyID4+CnN0cmVhbQpCVCAvRjEgMTYgVGYgNzIgNzIwIFRkIChFcGljZW50ZXIgZGVtbyBkb2N1bWVudCkgVGogMCAtMjggVGQgL0YxIDExIFRmIChQbGFjZWhvbGRlciBjb250ZW50IGZvciB0aGUgSW5kdXMgcGlsb3QgZGVtbyBkYXRhc2V0LikgVGogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjQ5NAolJUVPRgo=", "base64");

// Which pending-review tasks get a real attachment. One image (so a thumbnail
// renders) and one PDF (so the non-image file-link branch renders too); the
// third pending task stays comment-only, which is also realistic.
const EVIDENCE = [
  { s: "A", task: "Build a first exploratory list of 6-8 universities", file: "shortlist-draft.png", type: "image/png" },
  { s: "B", task: "Draft the Common App personal essay", file: "common-app-essay-draft-4.pdf", type: "application/pdf" },
];

const DOCUMENTS = [
  { s: "A", file: "Aniruddh_Kulkarni_Grade11_Term1_Report.pdf", at: "2026-11-12T10:00:00+05:30" },
  { s: "B", file: "Saanvi_Krishnamurthy_IB_Transcript.pdf", at: "2026-11-13T10:00:00+05:30", reqUni: UNI.JHU, reqTitle: "Official transcript" },
  { s: "B", file: "Saanvi_Krishnamurthy_SAT_Score_Report.pdf", at: "2026-09-02T10:00:00+05:30" },
  { s: "D", file: "Dhruv_Nambiar_IB_Transcript.pdf", at: "2026-10-19T10:00:00+05:30", reqUni: UNI.CMU, reqTitle: "Official transcript" },
  { s: "D", file: "Dhruv_Nambiar_SAT_Score_Report.pdf", at: "2026-10-15T10:00:00+05:30" },
  { s: "D", file: "Dhruv_Nambiar_Edinburgh_Conditional_Offer.pdf", at: "2026-11-18T18:40:00+05:30" },
];

// Re-running recreates the accounts with fresh ids, so the previous run's
// objects would linger as orphaned folders. Clear them out.
async function purgeStorage(userIds) {
  let purged = 0;
  for (const bucket of ["evidence", "documents"]) {
    for (const uid of userIds) {
      const paths = [];
      const top = await db.storage.from(bucket).list(uid, { limit: 1000 });
      if (top.error) continue;
      for (const entry of top.data) {
        if (entry.id === null) {
          // a folder (evidence nests one level deeper, under the task id)
          const inner = await db.storage.from(bucket).list(`${uid}/${entry.name}`, { limit: 1000 });
          if (inner.error) continue;
          for (const f of inner.data) paths.push(`${uid}/${entry.name}/${f.name}`);
        } else {
          paths.push(`${uid}/${entry.name}`);
        }
      }
      if (paths.length) {
        const { error } = await db.storage.from(bucket).remove(paths);
        if (!error) purged += paths.length;
      }
    }
  }
  return purged;
}

async function seedStorage(S, taskIdByKey, reqIdByKey) {
  for (const e of EVIDENCE) {
    const taskId = taskIdByKey.get(`${S[e.s]}|${e.task}`);
    if (!taskId) throw new Error(`no task "${e.task}" for ${e.s}`);
    const path = `${S[e.s]}/${taskId}/${e.file}`;
    const bytes = e.type === "application/pdf" ? PDF_BYTES : PNG_BYTES;
    const up = await db.storage.from("evidence").upload(path, bytes, { contentType: e.type, upsert: true });
    ok(`upload evidence ${e.file}`, up.error);
    ok(`set evidence_url ${e.file}`, (await db.from("tasks").update({ evidence_url: path }).eq("id", taskId)).error);
  }

  const rows = [];
  for (const d of DOCUMENTS) {
    const path = `${S[d.s]}/${d.file}`;
    const up = await db.storage.from("documents").upload(path, PDF_BYTES, { contentType: "application/pdf", upsert: true });
    ok(`upload document ${d.file}`, up.error);
    rows.push({
      owner_id: S[d.s], storage_path: path, uploaded_at: d.at,
      linked_requirement_id: d.reqUni ? reqIdByKey.get(`${S[d.s]}|${d.reqUni}|${d.reqTitle}`) ?? null : null,
    });
  }
  ok("insert documents", (await db.from("documents").insert(rows)).error);
  return { evidence: EVIDENCE.length, documents: rows.length };
}

// ===================================================================== main
const iso = (s, mins) => new Date(new Date(s).getTime() + mins * 60000).toISOString();

async function main() {
  const { removed, removedIds, id, country } = await run();
  const S = { A: id.A, B: id.B, D: id.D };
  const counsellor = id.C;

  const purged = await purgeStorage(removedIds);

  // profiles
  ok("insert student_profiles", (await db.from("student_profiles").insert(
    Object.entries(PROFILES).map(([k, p]) => ({
      user_id: S[k], ...p, assigned_counsellor_id: counsellor, onboarding_current_step: 7,
    })))).error);

  // caseload — assigned_counsellor_id above is what RLS reads
  // (public.counsels_student); counsellor_caseloads drives Team view.
  ok("insert counsellor_caseloads", (await db.from("counsellor_caseloads").insert(
    Object.keys(S).map((k) => ({ counsellor_id: counsellor, student_id: S[k], assigned_at: CASELOAD_SINCE[k] })))).error);

  ok("insert student_priorities", (await db.from("student_priorities").insert(
    Object.entries(PRIORITIES).map(([k, p]) => ({ student_id: S[k], ...p })))).error);

  // shortlist — country comes from public.universities, never typed by hand
  const slIns = await db.from("shortlist_entries").insert(SHORTLIST.map((e) => ({
    student_id: S[e.s], university_name: e.uni, course: e.course, country: country.get(e.uni),
    deadline: e.deadline, category: e.category, status: e.status, suggested_by: e.by,
    student_note: e.note ?? null,
  }))).select("id, student_id, university_name");
  ok("insert shortlist_entries", slIns.error);
  const slId = new Map(slIns.data.map((r) => [`${r.student_id}|${r.university_name}`, r.id]));

  const appIns = await db.from("applications").insert(APPLICATIONS.map((a) => ({
    student_id: S[a.s], shortlist_entry_id: slId.get(`${S[a.s]}|${a.uni}`),
    status: a.status, offer_conditions: a.offer_conditions ?? null,
  }))).select("id, student_id, shortlist_entry_id");
  ok("insert applications", appIns.error);
  const appId = new Map();
  for (const r of appIns.data) {
    const a = APPLICATIONS.find((x) => S[x.s] === r.student_id && slId.get(`${r.student_id}|${x.uni}`) === r.shortlist_entry_id);
    appId.set(`${r.student_id}|${a.uni}`, r.id);
  }

  const reqIns = await db.from("application_requirements").insert(
    REQUIREMENTS.map((r) => {
      const aid = appId.get(`${S[r.s]}|${r.uni}`);
      if (!aid) throw new Error(`no application for requirement ${r.s} / ${r.uni} / ${r.title}`);
      return {
        application_id: aid, title: r.title, requirement_type: r.type, status: r.status,
        ai_extracted: false, submitted_at: r.submitted_at ?? null,
        confirmed_by: r.status === "complete" ? counsellor : null,
        confirmed_at: r.confirmed_at ?? null,
      };
    })).select("id, application_id, title");
  ok("insert application_requirements", reqIns.error);
  // key: <student>|<uni>|<title> — resolved back through the application map
  const appUniById = new Map([...appId.entries()].map(([k, v]) => [v, k]));
  const reqIdByKey = new Map(reqIns.data.map((r) => [`${appUniById.get(r.application_id)}|${r.title}`, r.id]));

  const msIns = await db.from("roadmap_milestones").insert(
    MILESTONES.map((m) => ({ student_id: S[m.s], title: m.title }))).select("id, student_id, title");
  ok("insert roadmap_milestones", msIns.error);
  const msId = new Map(msIns.data.map((r) => [`${r.student_id}|${r.title}`, r.id]));

  const taskIns = await db.from("tasks").insert(TASKS.map((t) => {
    const mid = msId.get(`${S[t.s]}|${t.m}`);
    if (!mid) throw new Error(`no milestone "${t.m}" for ${t.s}`);
    return {
      milestone_id: mid, student_id: S[t.s], title: t.title, category: t.cat,
      assignee: t.assignee ?? "student", status: t.status, due_date: t.due,
      evidence_comment: t.comment ?? null, pending_review_at: t.pending ?? null,
      confirmed_by: t.status === "complete" ? counsellor : null,
      confirmed_at: t.confirmed ?? null,
    };
  })).select("id, student_id, title");
  ok("insert tasks", taskIns.error);
  const taskIdByKey = new Map(taskIns.data.map((r) => [`${r.student_id}|${r.title}`, r.id]));

  ok("insert notes", (await db.from("notes").insert(NOTES.map((n) => ({
    student_id: S[n.s], author_id: n.author === "C" ? counsellor : S[n.author],
    visibility: n.vis, type: n.type, raw_text: n.text, final_text: n.text,
    ai_cleaned: false, created_at: n.at,
  })))).error);

  ok("insert calendar_events", (await db.from("calendar_events").insert(EVENTS.map((e) => ({
    student_id: S[e.s], counsellor_id: counsellor, title: e.title,
    starts_at: e.start, ends_at: iso(e.start, e.mins), google_synced: false,
  })))).error);

  ok("insert notifications", (await db.from("notifications").insert(NOTIFICATIONS.map((n) => ({
    user_id: S[n.s], type: n.type, title: n.title, body: n.body,
    cta_label: n.cta[0], cta_href: n.cta[1], read_at: n.read ?? null, created_at: n.at,
  })))).error);

  const storage = await seedStorage(S, taskIdByKey, reqIdByKey);

  // ------------------------------------------------------- self-checks
  const sids = Object.values(S);
  const fail = (m) => { throw new Error(`SELF-CHECK FAILED: ${m}`); };

  const cl = await db.from("counsellor_caseloads").select("student_id").eq("counsellor_id", counsellor);
  ok("check caseload", cl.error);
  if (cl.data.length !== 3) fail(`caseload is ${cl.data.length}, expected 3`);

  const foreign = await db.from("student_profiles").select("user_id")
    .eq("assigned_counsellor_id", counsellor).not("user_id", "in", `(${sids.join(",")})`);
  ok("check foreign students", foreign.error);
  if (foreign.data.length) fail(`${foreign.data.length} students outside the demo assigned to the demo counsellor`);

  const tAll = await db.from("tasks").select("title, status, pending_review_at, confirmed_by, confirmed_at").in("student_id", sids);
  ok("check tasks", tAll.error);
  for (const t of tAll.data) {
    if (t.status === "complete" && (!t.confirmed_by || !t.confirmed_at || !t.pending_review_at ||
        new Date(t.pending_review_at) > new Date(t.confirmed_at)))
      fail(`task "${t.title}" is complete but skipped the confirmation gate`);
    if (t.status === "pending_review" && (!t.pending_review_at || t.confirmed_by))
      fail(`task "${t.title}" has a malformed pending_review state`);
  }

  const appIds = appIns.data.map((r) => r.id);
  const rAll = await db.from("application_requirements")
    .select("title, status, submitted_at, confirmed_by, confirmed_at").in("application_id", appIds);
  ok("check requirements", rAll.error);
  for (const r of rAll.data) {
    if (r.status === "complete" && (!r.confirmed_by || !r.confirmed_at || !r.submitted_at))
      fail(`requirement "${r.title}" is complete but skipped the confirmation gate`);
  }

  // No faked AI anywhere.
  const aiCounts = await Promise.all([
    db.from("notes").select("id", { count: "exact", head: true }).in("student_id", sids).eq("ai_cleaned", true),
    db.from("application_requirements").select("id", { count: "exact", head: true }).in("application_id", appIds).eq("ai_extracted", true),
    db.from("ai_action_log").select("id", { count: "exact", head: true }).in("student_id", sids),
    db.from("student_signals").select("id", { count: "exact", head: true }).in("student_id", sids),
    db.from("risk_flags").select("id", { count: "exact", head: true }).in("student_id", sids),
    db.from("reassignment_snapshots").select("id", { count: "exact", head: true }).in("student_id", sids),
  ]);
  const aiTotal = aiCounts.reduce((n, r) => { ok("check ai artefacts", r.error); return n + (r.count ?? 0); }, 0);
  if (aiTotal > 0) fail(`${aiTotal} AI artefacts seeded; this dataset must contain none`);

  const counts = {};
  for (const [t, col] of [["student_profiles", "user_id"], ["shortlist_entries", "id"], ["applications", "id"],
                          ["roadmap_milestones", "id"], ["tasks", "id"], ["notes", "id"],
                          ["calendar_events", "id"], ["notifications", "id"]]) {
    const r = await db.from(t).select(col, { count: "exact", head: true })
      .in(t === "student_profiles" ? "user_id" : t === "notifications" ? "user_id" : "student_id", sids);
    ok(`count ${t}`, r.error);
    counts[t] = r.count;
  }
  counts.application_requirements = rAll.data.length;

  console.log(`Removed ${removed} pre-existing @${DOMAIN} account(s); purged ${purged} orphaned storage object(s).`);
  console.log("Created 4 accounts; caseload = 3 students, and nobody else.");
  counts.documents = storage.documents;
  console.log("Row counts:", JSON.stringify(counts));
  console.log(`Storage: ${storage.evidence} evidence file(s), ${storage.documents} document(s) uploaded.`);
  console.log("Self-checks passed: tick-then-confirm intact, zero AI artefacts.");
}

main().catch((e) => { console.error(String(e.message ?? e)); process.exit(1); });
