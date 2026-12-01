// Stage 15 A4: self-directed work for all 8 subjects, and public events. Run as
// the Epicenter admin. Events: the official page was fetched and the evidence
// text found on it (check below). Books are named, never summarised.
import { createClient } from "@supabase/supabase-js";
const S = {
  economics: ["Economics", "a question you can answer with public data, such as prices, wages or transport near you", "Poor Economics (Abhijit Banerjee and Esther Duflo), The Undercover Economist (Tim Harford), Thinking, Fast and Slow (Daniel Kahneman)", "Collect one set of local prices or wages every week for two months, map what changes, and explain why", "the Global Essay Prize (John Locke Institute) and the National High School Journal of Science"],
  business: ["Business", "how one real organisation makes a decision, using what it publishes", "The Lean Startup (Eric Ries), Shoe Dog (Phil Knight), Good Strategy Bad Strategy (Richard Rumelt)", "Run a small venture for one term with real customers, and keep a record of every decision, cost and change", "the Global Essay Prize (John Locke Institute)"],
  computer_science: ["Computer Science", "an algorithm or system you have built and measured yourself", "Code (Charles Petzold), The Pattern on the Stone (W. Daniel Hillis), Algorithms to Live By (Brian Christian and Tom Griffiths)", "Build a tool that one real group of people uses, fix what they report, and write up what you changed", "the National High School Journal of Science"],
  ai_engineering: ["AI", "a small model you trained and tested on an open dataset", "The Alignment Problem (Brian Christian), Artificial Intelligence: A Guide for Thinking Humans (Melanie Mitchell), Weapons of Math Destruction (Cathy O'Neil)", "Train a model on an open dataset, find where it fails, and document why", "the National High School Journal of Science"],
  engineering: ["Engineering", "a design you built, tested and improved", "Structures: Or Why Things Don't Fall Down (J. E. Gordon), The New Science of Strong Materials (J. E. Gordon), To Engineer Is Human (Henry Petroski)", "Design and build something that solves one problem at school or at home, then test three versions of it", "the Journal of Emerging Investigators and the National High School Journal of Science"],
  political_science_sociology: ["Politics and Society", "a decision or institution near you, using documents and interviews", "Why Nations Fail (Daron Acemoglu and James Robinson), Justice (Michael Sandel), India After Gandhi (Ramachandra Guha)", "Follow one local decision from start to finish: the meetings, the people affected, and what changed", "the Concord Review, the Global Essay Prize and the R.A. Butler Politics Prize"],
  psychology: ["Psychology", "a small, ethical study of behaviour, with consent from everyone taking part", "Thinking, Fast and Slow (Daniel Kahneman), The Man Who Mistook His Wife for a Hat (Oliver Sacks), Influence (Robert Cialdini)", "Design a simple, ethical survey or experiment at school with your teacher's approval, and report what you found", "the National High School Journal of Science and the Global Essay Prize"],
  biology_medicine: ["Biology and Medicine", "an experiment or a review of published studies on one question", "The Gene (Siddhartha Mukherjee), Being Mortal (Atul Gawande), The Selfish Gene (Richard Dawkins)", "Survey the plants, insects or water of one place every month and publish the record", "the Journal of Emerging Investigators"],
};
const base = { organiser: "Self-directed", grades: [9, 10, 11, 12], india_eligible: null, cost_type: "free", pay_to_play: false, format: "online", self_paced: true, recurring: true, registration_url: null, source_url: null, evidence: [], status: "approved", scope: "global" };
const rows = Object.entries(S).flatMap(([s, [n, q, books, project, where]]) => [
  { ...base, type: "paper", title: `Write a paper on ${n}`, subjects: [s], vertical: "super_curricular", effort_hours: 40, ib_links: ["EE"], value_note: `Your own question, your own words. A good start is ${q}. It can be submitted to ${where}: check each one's rules first.` },
  { ...base, type: "independent_project", title: `Independent project in ${n}`, subjects: [s], vertical: "super_curricular", effort_hours: 30, ib_links: ["CAS"], value_note: `${project}.` },
  { ...base, type: "reading_list", title: `Reading list: ${n}`, subjects: [s], vertical: "super_curricular", effort_hours: 20, ib_links: [], value_note: `${books}. Keep short notes on what you agree and disagree with.` },
]);
const events = [
  { title: "LSE public events", organiser: "London School of Economics", subjects: ["economics", "political_science_sociology", "business"], url: "https://www.lse.ac.uk/events", ev: "Free and open to all", india: null, format: "hybrid", note: "Public talks by economists and political scientists. Listings change often, so check which are online." },
  { title: "Gresham College lectures", organiser: "Gresham College", subjects: ["political_science_sociology", "biology_medicine", "psychology", "computer_science"], url: "https://www.gresham.ac.uk/whats-on", ev: "watch online", india: true, format: "hybrid", note: "Free public lectures in London that can be watched online from anywhere." },
  { title: "Kaapi with Kuriosity", organiser: "ICTS-TIFR, Bangalore", subjects: ["engineering", "computer_science", "biology_medicine"], url: "https://www.icts.res.in/outreach/kaapi-with-kuriosity", ev: "monthly public lecture series", india: true, format: "in_person", note: "A monthly public science lecture in Bangalore." },
];
for (const e of events) {
  const t = (await (await fetch(e.url, { headers: { "user-agent": "Mozilla/5.0" } })).text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (!t.toLowerCase().includes(e.ev.toLowerCase())) { console.log("SKIPPED, evidence not found:", e.title); continue; }
  rows.push({ ...base, type: "event", title: e.title, organiser: e.organiser, subjects: e.subjects, vertical: "super_curricular", effort_hours: 2, ib_links: [], value_note: e.note, registration_url: e.url, source_url: e.url, evidence: [e.ev], india_eligible: e.india, format: e.format });
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const { error: e } = await db.auth.signInWithPassword({ email: process.env.EPI_EMAIL, password: process.env.EPI_PASSWORD }); if (e) throw e;
const { data: have } = await db.from("opportunities").select("title, organiser"); const seen = new Set(have.map((r) => `${r.title}|${r.organiser}`));
const todo = rows.filter((r) => !seen.has(`${r.title}|${r.organiser}`));
if (todo.length) { const { error } = await db.from("opportunities").insert(todo); if (error) throw error; }
console.log("inserted", todo.length, "of", rows.length);
