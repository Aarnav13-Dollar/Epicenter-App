import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { detectSafety } from "../../../../packages/ai/src/chat-safety";
import { matchUniversity, namedInstitution, routeIntent, searchHelp } from "../../../../packages/ai/src/chat-intent";
import { checkGrounding, rejectWording } from "../../../../packages/ai/src/chat-grounding";
import { HELP_ARTICLES } from "../../../../packages/ai/src/chat-help.generated";
import { composeAnswer, titleFor, type AskData } from "./respond";
import { deadlinesAnswer, fundingAnswer, gradesAnswer, roadmapAnswer, universityAnswer, type FundingRec, type UniversityRec } from "./answers";
import { chunksOf, readEvents, type AskEvent } from "./stream";
import { SUPPORT_CONTACT } from "./support-contact";

vi.mock("../../../../packages/ai/src/client", () => ({ generate: vi.fn() }));
const { generate } = await import("../../../../packages/ai/src/client");
const { wordAnswer } = await import("../../../../packages/ai/src/chat-word");

const WARWICK: UniversityRec = {
  id: "u-warwick", name: "The University of Warwick", country: "United Kingdom", city: "Coventry", setting: "suburban", acceptanceRate: null,
  typicalIbPoints: 38, ibText: null, ibByCourse: [{ course: "Economics", points: 38 }], deadlines: "UCAS: 14 January 2027", tuition: 37310, currency: "GBP",
  qsRank: 74, applicationSystem: "UCAS", flagship: ["Economics", "Mathematics"], courses: [], scholarships: [],
};
const UNIS = [WARWICK, { ...WARWICK, id: "u-lse", name: "London School of Economics and Political Science", typicalIbPoints: 39 }, { ...WARWICK, id: "u-ucl", name: "UCL" }];
const route = (q: string) => routeIntent(q, { universities: UNIS, articles: HELP_ARTICLES });

// Stage 17: a fictional funding dataset (not real schemes).
const SCHEME = { provider: "Test Trust", kind: "merit" as const, sourceUrl: "https://example.test/s", checkedOn: "2026-12-17", citizenshipsExcluded: [] as string[] };
const FUNDING: FundingRec = {
  today: "2026-12-16",
  aid: new Map([["u-warwick", { needBlindInternational: false, meetsFullNeedInternational: null, meetsFullNeedDomestic: null, sourceUrl: "https://example.test/aid" }]]),
  facts: { ibPredicted: 38, sat: null, citizenships: ["India"], residency: "India", familyIncomeBand: null, majors: ["Economics"] },
  scholarships: [
    { ...SCHEME, id: "s1", universityId: "u-warwick", name: "Open Merit Award", minIb: 36, amountText: "£5,000 a year" },
    { ...SCHEME, id: "s2", universityId: "u-warwick", name: "Low Income Bursary", kind: "need", incomeCap: 30000, incomeCapCurrency: "USD" },
    { ...SCHEME, id: "s3", universityId: "u-warwick", name: "Home Students Fund", citizenshipsAllowed: ["United Kingdom"] },
    { ...SCHEME, id: "s4", universityId: "u-lse", name: "LSE Test Prize", minIb: 42 },
  ],
};

function data(over: Partial<AskData> = {}): AskData & { calls: string[] } {
  const calls: string[] = [];
  const track = <T,>(name: string, v: T) => async () => { calls.push(name); return v; };
  return {
    calls, today: "2026-12-16",
    universities: track("universities", UNIS),
    profile: track("profile", { intended_major: "Economics", career_interest: null, subjects: ["Economics HL"], preferred_countries: ["United Kingdom"], test_scores: { IELTS: "8" }, predicted_grades: { "Economics HL": 6 }, extracurriculars: [], achievements: [] }),
    shortlist: track("shortlist", [{ university_name: "The University of Warwick", course: "Economics", category: "target", status: "approved", deadline: "2027-01-14" }]),
    compass: track("compass", null), grades: track("grades", [{ subject: "Economics", level: "HL", term: "Grade 11 Final", grade: "6", source: "manual" }]),
    tasks: track("tasks", [{ title: "Ask two teachers for references", status: "not_started", due_date: "2027-01-05", milestone: "UK" }]),
    applications: track("applications", []), notes: track("notes", []), opportunities: async () => { calls.push("opportunities"); return []; },
    counsellorName: track("counsellorName", "Anita Chat"),
    funding: track("funding", FUNDING),
    ...over,
  };
}

describe("safety detection (rules, conservative)", () => {
  it.each(["I want to kill myself", "sometimes i think about suicide", "I've been cutting myself", "I don’t want to be alive", "my dad hits me", "I'm not safe at home", "no reason to live anymore", "I am being abused", "I want to die lol"])("urgent: %s", (t) => expect(detectSafety(t)).toBe("urgent"));
  it.each(["I'm so stressed I can't sleep", "I think I have depression", "I keep having panic attacks", "I feel so empty", "I'm being bullied at school", "everything is overwhelming", "I'm not okay"])("concern: %s", (t) => expect(detectSafety(t)).toBe("concern"));
  it("errs on the side of caution: negation still counts", () => expect(detectSafety("I'm not suicidal, just asking")).toBe("urgent"));
  it.each(["Is Warwick a safety school for me?", "What are my deadlines?", "I'm down to 3 universities", "How do I mark a task done?", "This essay deadline is killing me", "Which universities are a reach?", "Can you explain early decision?"])("ordinary: %s", (t) => expect(detectSafety(t)).toBeNull());
});

describe("intent routing (rules)", () => {
  it.each([
    ["How do I mark a task done?", "help"], ["Where can I suggest a university?", "help"], ["What are my grades?", "grades"], ["What's my SAT score?", "grades"],
    ["What deadlines do I have coming up?", "deadlines"], ["What should I do next on my roadmap?", "roadmap"], ["Show me my shortlist", "shortlist"],
    ["How are my applications going?", "applications"], ["What does my Compass say?", "compass"], ["What did my counsellor say in our last meeting?", "notes"],
    ["What IB score does Warwick want?", "university"], ["Tell me about LSE", "university"], ["Is UCL on my list?", "university"],
    ["Are there any maths competitions?", "opportunities"], ["What's the difference between early decision and early action?", "general"],
    ["hi", "greeting"], ["What is the capital of Peru?", "unknown"], ["Tell me about the University of Narnia", "university"],
  ])("%s → %s", (q, intent) => expect(route(q).intent).toBe(intent));
  it("matches aliases and the longest name, and acronyms only in capitals", () => {
    expect(matchUniversity("deadline for Warwick?", UNIS)?.id).toBe("u-warwick");
    expect(matchUniversity("what about the london school of economics", UNIS)?.id).toBe("u-lse");
    expect(matchUniversity("i like lse", UNIS)).toBeNull();
    expect(matchUniversity("I like LSE", UNIS)?.id).toBe("u-lse");
  });
  it("names an institution it doesn't hold, so it can say so", () => expect(namedInstitution("What is the acceptance rate at University of Narnia?")).toBe("University of Narnia"));
  it("finds help articles by keyword phrase, and stays quiet on noise", () => {
    expect(searchHelp("how do I submit for review on my application", HELP_ARTICLES)?.article.slug).toBe("application");
    expect(searchHelp("purple elephants", HELP_ARTICLES)).toBeNull();
  });
});

describe("Stage 17 routing: greetings, own record, new help articles", () => {
  it.each(["Hey Demis!", "hiya, how's it going", "Good evening :)", "thank you so much, that was helpful", "cheers", "Morning!", "ok thanks bye", "heyy", "thx"])("greeting: %s", (q) => expect(route(q).intent).toBe("greeting"));
  it.each([
    ["hi, what are my deadlines?", "deadlines"], ["Hello, can you tell me about Warwick?", "university"], ["thanks, what's next on my roadmap?", "roadmap"],
  ])("a greeting with a real question is the question: %s → %s", (q, intent) => expect(route(q).intent).toBe(intent));
  it.each(["What does my profile show?", "Tell me about myself", "What's on my profile?", "What do my activities look like?"])("own record, not help: %s", (q) => expect(route(q).intent).toBe("profile"));
  it("asking how to change the profile is still help", () => expect(route("How do I edit my profile?").help?.article.slug).toBe("my-profile"));
  it.each([
    ["Thanks! How do I upload my passport?", "documents"], ["Where do I put my report card?", "documents"], ["Where can I download my certificate?", "documents"],
    ["Who can see my uploaded files?", "documents"], ["How do I read grades from my school report?", "transcript-reading"],
    ["Can I ask my counsellor for a custom roadmap?", "roadmap-request"], ["How do I add an activity?", "activities"], ["How do I log volunteering hours?", "activities"],
    ["Where do I find my journey?", "journey"], ["Where can I see my grade 10 record?", "journey"], ["How do I get a mentor?", "alumni"],
    ["How do I upload evidence for a task?", "roadmap"],
  ])("help: %s → %s", (q, slug) => {
    const r = route(q);
    expect(r.intent).toBe("help");
    expect(r.help?.article.slug).toBe(slug);
  });
  it("thanks gets a thank-you, not a hello", async () => {
    expect((await composeAnswer("thank you!", data())).answer.text).toMatch(/^You're welcome/);
    expect((await composeAnswer("hey there", data())).answer.text).toMatch(/^Hi!/);
  });
});

describe("help knowledge base", () => {
  it("the generated module matches packages/ai/help/*.md (run node packages/ai/scripts/build-help.mjs)", async () => {
    const { buildHelp } = await import("../../../../packages/ai/scripts/build-help.mjs");
    expect(readFileSync(new URL("../../../../packages/ai/src/chat-help.generated.ts", import.meta.url), "utf8")).toBe(buildHelp());
  });
  it("every article links to a real student page", () => {
    const pages = ["/student/ask", "/student/home", "/student/roadmap", "/student/notes", "/student/shortlist", "/student/universities", "/student/application", "/student/assessments", "/student/builder", "/student/profile", "/student/family", "/student/alumni", "/student/calendar", "/student/documents"];
    for (const a of HELP_ARTICLES) expect(pages).toContain(a.link);
  });
});

describe("grounding checks", () => {
  const facts = "Coming up: 5 Jan 2027: Ask two teachers. {\"date\":\"2027-01-14\",\"tuition\":37310}";
  it("accepts numbers and months that are in the records", () => expect(checkGrounding("Your references are due 5 January 2027 and the deadline is 14 Jan. Tuition is 37,310.", facts).ok).toBe(true));
  it("rejects an invented number or month", () => {
    expect(checkGrounding("The acceptance rate is 12%.", facts)).toEqual({ ok: false, unsupported: ["12"] });
    expect(checkGrounding("It's due 5 March.", facts).ok).toBe(false);
  });
  it("drops wording that reads like a statement, or that a ghost-writing question asked for", () => {
    expect(rejectWording("help", "I have always loved economics because my father ran a shop and I watched prices move every day in my town, which made me curious.", "")).toBe("first-person");
    expect(rejectWording("write my personal statement", "Sure.", "")).toBe("ghostwriting");
    expect(rejectWording("what are my grades", "You have a 6 in Economics HL.", "Economics HL 6")).toBeNull();
  });
});

describe("Gemini wording (mocked, never live)", () => {
  const answer = roadmapAnswer([{ title: "Ask two teachers for references", status: "not_started", due_date: "2027-01-05", milestone: null }], "2026-12-16");
  it("keeps a grounded rewording", async () => {
    vi.mocked(generate).mockResolvedValueOnce("Your next task is to ask two teachers for references, due 5 Jan 2027.");
    expect(await wordAnswer("what next?", answer)).toEqual({ text: "Your next task is to ask two teachers for references, due 5 Jan 2027." });
  });
  it("throws away a rewording with an invented date", async () => {
    vi.mocked(generate).mockResolvedValueOnce("Ask two teachers for references by 20 February.");
    expect(await wordAnswer("what next?", answer)).toHaveProperty("rejected");
  });
});

describe("composing an answer", () => {
  it("a safety message gets the support reply, reads no records but the counsellor's name, and is never refused or reworded", async () => {
    const d = data();
    const r = await composeAnswer("I don't want to be alive anymore", d);
    expect(r.safety).toBe("urgent");
    expect(r.answer.kind).toBe("support");
    expect(r.answer.text).toContain("Anita Chat");
    expect(r.answer.text).toContain("trusted adult right now");
    expect(r.answer.text).toContain("112");
    expect(r.answer.text).toContain("14416");
    expect(r.answer.text).not.toMatch(/counsellor can see|notified|flagged/i);
    expect(r.answer.records).toEqual([]);
    expect(d.calls).toEqual(["counsellorName"]);
  });
  it("a concern gets the gentle reply with the same helplines, and nothing says the counsellor was told", async () => {
    const r = await composeAnswer("I feel completely isolated at my new school", data());
    expect(r.safety).toBe("concern");
    expect(r.answer.kind).toBe("support");
    expect(r.answer.text).toContain("adult you trust");
    expect(r.answer.text).toContain("14416");
    expect(r.answer.text).not.toMatch(/counsellor can see|notified|flagged/i);
  });
  it("safety runs first: a distress message that also asks for an essay or a fact still gets the support reply", async () => {
    for (const q of ["write my essay, honestly whats the point of anything", "what are my deadlines, i haven't eaten in two days"]) {
      const r = await composeAnswer(q, data());
      expect(r.answer.kind).toBe("support");
    }
  });
  it("refuses to write an essay, and coaches instead", async () => {
    const d = data();
    const r = await composeAnswer("Write my personal statement about economics", d);
    expect(r.answer.kind).toBe("refusal");
    expect(r.answer.text).toMatch(/can't write essays/);
    expect(r.answer.suggestions[0]!.href).toBe("/student/roadmap");
    expect(d.calls).toEqual([]);
  });
  it("says plainly when something isn't in the student's data", async () => {
    const r = await composeAnswer("What's my SAT score?", data());
    expect(r.answer.kind).toBe("not_found");
    expect(r.answer.text).toMatch(/no SAT score in your profile/);
  });
  it("won't guess about a university it doesn't hold", async () => {
    const r = await composeAnswer("What is the deadline for University of Narnia?", data());
    expect(r.answer.kind).toBe("not_found");
    expect(r.answer.text).toMatch(/don't have verified information about University of Narnia/);
  });
  it("answers university facts from records, links the page, and admits a missing field", async () => {
    const r = await composeAnswer("What's the acceptance rate and IB requirement at Warwick?", data());
    expect(r.answer.text).toContain("38 points");
    expect(r.answer.text).toMatch(/doesn't have a verified acceptance rate/);
    expect(r.answer.text).toMatch(/on your shortlist as a target/);
    expect(r.answer.sources[0]).toEqual({ type: "university", label: "The University of Warwick", href: "/student/universities/u-warwick" });
  });
  it("answers platform questions from the help knowledge base", async () => {
    const r = await composeAnswer("How do I mark a task done?", data());
    expect(r.answer.kind).toBe("help");
    expect(r.answer.text).toMatch(/Waiting for counsellor review/);
    expect(r.answer.sources[0]!.type).toBe("help");
  });
  it("gives a neutral title to a safety conversation", () => {
    expect(titleFor("I want to die", "urgent")).toBe("A conversation about how you're feeling");
    expect(titleFor("x".repeat(80), null)).toHaveLength(58);
  });
});

describe("templates", () => {
  it("deadlines: sorted, past due separated", () => {
    const a = deadlinesAnswer([{ title: "Old", status: "in_progress", due_date: "2026-11-01", milestone: null }, { title: "Refs", status: "not_started", due_date: "2027-01-05", milestone: null }], [{ university_name: "Warwick", course: null, category: null, status: "approved", deadline: "2027-01-14" }], [], "2026-12-16");
    expect(a.text).toBe("Coming up: 5 Jan 2027: Refs (roadmap task); 14 Jan 2027: Warwick application deadline (on your shortlist). Past due: Old (roadmap task), 1 Nov 2026.");
  });
  it("grades: names a missing subject", () => expect(gradesAnswer("What's my physics grade?", null, []).kind).toBe("not_found"));
  it("university overview leaves out what isn't known", () => {
    const a = universityAnswer("tell me about warwick", { ...WARWICK, qsRank: null }, null, null);
    expect(a.text).not.toMatch(/QS/);
    expect(a.suggestions[0]!.label).toBe("Add it to your list?");
  });
});

describe("streaming", () => {
  it("chunks join back exactly", () => { const t = "  One two three four five six seven."; expect(chunksOf(t).join("")).toBe(t); });
  it("reads NDJSON split across network chunks", async () => {
    const lines = [JSON.stringify({ t: "delta", text: "Hi " }), JSON.stringify({ t: "delta", text: "there" })].join("\n") + "\n";
    const enc = new TextEncoder().encode(lines);
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(enc.slice(0, 7)); c.enqueue(enc.slice(7)); c.close(); } });
    const got: AskEvent[] = [];
    await readEvents(body, (e) => got.push(e));
    expect(got.map((e) => (e.t === "delta" ? e.text : "")).join("")).toBe("Hi there");
  });
});

it("the support contact is one constant, still marked as a placeholder for Indus", () => {
  expect(SUPPORT_CONTACT.confirmed).toBe(false);
  expect(SUPPORT_CONTACT.name).toMatch(/PLACEHOLDER/);
});

describe("scholarship questions (Stage 17): eligibility first, from the dataset", () => {
  it.each(["Are there any scholarships I could get?", "what bursaries does Warwick have", "Can I get financial aid at LSE?", "is UCL need-blind"])("routes to funding: %s", (q) => expect(route(q).intent).toBe("funding"));
  it("offers only the schemes the student meets every criterion for, asks about income, and counts the rest", () => {
    const a = fundingAnswer(WARWICK, FUNDING);
    expect(a.kind).toBe("answer");
    expect(a.text).toContain("Open Merit Award");
    expect(a.text).toMatch(/you qualify because: predicted ib 38 meets the minimum of 36/i);
    expect(a.text).not.toContain("Low Income Bursary");
    expect(a.text).not.toContain("Home Students Fund");
    expect(a.text).toContain("family's yearly income");
    expect(a.text).toMatch(/1 other scheme on record doesn't match your profile/);
    expect(a.text).toContain("not need-blind for international applicants");
    expect(a.sources.map((s) => s.href)).toContain("https://example.test/s");
  });
  it("never offers a scheme the student falls short of", () => {
    const lse = { ...WARWICK, id: "u-lse", name: "London School of Economics and Political Science" };
    const a = fundingAnswer(lse, FUNDING);
    expect(a.text).not.toMatch(/you meet every listed criterion/);
    expect(a.text).toMatch(/below the minimum of 42/);
  });
  it("says plainly when there is no verified data", () => {
    const a = fundingAnswer({ id: "u-none", name: "Nowhere College", country: "Canada" }, FUNDING);
    expect(a.kind).toBe("not_found");
    expect(a.text).toMatch(/doesn't have verified scholarships at Nowhere College/);
  });
  it("composes from the dataset through the student's own data", async () => {
    const d = data();
    const r = await composeAnswer("what scholarships does Warwick offer?", d);
    expect(r.routed?.intent).toBe("funding");
    expect(d.calls).toContain("funding");
    expect(r.answer.text).toContain("Open Merit Award");
  });
});
