// A few real candidates for the demo review queue. Each page was read on
// 30 Nov 2026; they are pending on purpose, so nothing here reaches a student.
import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const { error } = await db.auth.signInWithPassword({ email: process.env.EPI_EMAIL, password: process.env.EPI_PASSWORD });
if (error) throw error;
const base = { status: "pending", scope: "global", recurring: true };
const rows = [
  { title: "International Linguistics Olympiad 2027", organiser: "IOL", type: "olympiad", subjects: ["computer_science"], vertical: "academic", grades: [9, 10, 11, 12], india_eligible: null, eligibility_notes: "Entry is through a national team.", effort_hours: 50, format: "in_person", event_date: "2027-07-21", registration_url: "https://ioling.org/", source_url: "https://ioling.org/", evidence: ["July 21st to July 28th, 2027"], value_note: "Logic and language puzzles. Useful for computer science and AI." },
  { title: "Gould Prize for Essays in English Literature", organiser: "Trinity College, Cambridge", type: "essay_contest", subjects: ["political_science_sociology"], vertical: "super_curricular", grades: [11], india_eligible: null, eligibility_notes: "Year 12 or Lower 6th. Check international eligibility.", effort_hours: 25, format: "online", last_deadline: "2026-07-31", registration_url: "https://www.trin.cam.ac.uk/undergraduate/essay-prizes/english-literature/", source_url: "https://www.trin.cam.ac.uk/undergraduate/essay-prizes/english-literature/", evidence: ["31 July 2026"], value_note: "A serious literary essay, for students whose politics or law interest runs through texts." },
  { title: "Deep Learning Institute", organiser: "NVIDIA", type: "course", subjects: ["ai_engineering", "computer_science"], vertical: "super_curricular", grades: [11, 12], india_eligible: true, eligibility_notes: "Online.", cost_type: "paid", cost_note: "Some free, some paid courses.", effort_hours: 16, format: "online", self_paced: true, registration_url: "https://www.nvidia.com/en-in/training/", source_url: "https://www.nvidia.com/en-in/training/", evidence: ["Deep Learning Institute"], value_note: "Hands-on GPU and deep learning labs." },
];
const { data: have } = await db.from("opportunities").select("title");
for (const r of rows) if (!have.some((h) => h.title === r.title)) { const { error: e } = await db.from("opportunities").insert({ ...base, ...r }); if (e) throw e; console.log("queued", r.title); }
