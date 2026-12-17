import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 15, one section per item. Fixture accounts only.
test.describe.configure({ mode: "serial" });
const PW = "Test-Passw0rd!"; const S13 = "13000000-0000-0000-0000-000000000001";
const STUDENT = "s13-student@epicenter-test.dev"; const COUNSELLOR = "rls-counsellor1@epicenter-test.dev";
async function login(page: Page, email: string, home: string) {
  await page.context().clearCookies(); await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click('button[type="submit"]'); await page.waitForURL(`**${home}`);
}
const asStudent = (page: Page) => login(page, STUDENT, "/student/home");

test("A1: a finished attempt can be opened, with the student's own answers and marks", async ({ page }) => {
  const s = await clientFor(STUDENT, PW);
  const { data: open } = await s.from("assessment_attempts").select("id").eq("assessment_id", "reasoning-v1").eq("status", "in_progress").maybeSingle();
  const id = (open ?? (await s.from("assessment_attempts").insert({ student_id: S13, assessment_id: "reasoning-v1" }).select("id").single()).data)!.id as string;
  await s.from("assessment_responses").upsert([{ attempt_id: id, item_id: "reasoning-v1-01", value: "A" }, { attempt_id: id, item_id: "reasoning-v1-02", value: "B" }]);
  expect((await s.rpc("attempt_marks", { target: id })).data).toEqual([]); // nothing while it is open
  await s.rpc("complete_assessment", { target: id });
  const marks = (await s.rpc("attempt_marks", { target: id })).data as { item_id: string; correct: boolean }[];
  expect(marks).toHaveLength(16);
  expect(Object.keys(marks[0]!).sort()).toEqual(["correct", "item_id"]);
  await asStudent(page);
  await page.goto("/student/assessments");
  await page.locator(`a[href="/student/assessments/attempts/${id}"]`).click();
  await expect(page.getByRole("heading", { name: "Reasoning: your answers" })).toBeVisible();
  await expect(page.locator("main ol > li")).toHaveCount(16);
  await expect(page.getByText("Left blank")).toHaveCount(14);
  await expect(page.locator("main ol").getByText(/^(Right|Not right)$/)).toHaveCount(16);
  // Another student can read neither the page nor the marks.
  const other = await clientFor("rls-student2@epicenter-test.dev", PW);
  expect((await other.rpc("attempt_marks", { target: id })).data).toEqual([]);
});

test("A2: University and life is asked directly and saved", async ({ page }) => {
  test.setTimeout(90_000);
  await asStudent(page);
  await page.goto("/student/assessments/university_life");
  const start = page.getByRole("button", { name: "Start", exact: true }); const progress = page.getByRole("progressbar", { name: "Progress" });
  await expect(start.or(progress)).toBeVisible(); if (await start.isVisible()) await start.click();
  await expect(progress).toBeVisible();
  const pick = async (n: number, label: string) => page.locator("main fieldset").nth(n).getByText(label, { exact: true }).click();
  for (const [n, l] of [[0, "A big city"], [1, "Large, with lots going on"], [2, "In the UK"], [3, "Mild, with seasons"], [4, "Small classes and discussion"]] as const) await pick(n, l);
  await page.getByRole("button", { name: "Next", exact: true }).click(); await expect(page.getByText("Page 2 of 4")).toBeVisible();
  for (const [n, l] of [[0, "One subject in depth, as in the UK"], [1, "Under £30,000"], [2, "Lots of clubs and societies"], [3, "I want to, I haven't yet"], [4, "Yes, internships in my field"]] as const) await pick(n, l);
  for (const p of [3, 4]) { await page.getByRole("button", { name: "Next", exact: true }).click(); await expect(page.getByText(`Page ${p} of 4`)).toBeVisible(); for (let n = 0; n < (p === 3 ? 5 : 3); n++) await pick(n, "Moderately accurate"); }
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "Finished. Nice work." })).toBeVisible();
  const c = await clientFor(COUNSELLOR, PW);
  const { data } = await c.from("assessment_results").select("scores").eq("student_id", S13).eq("assessment_key", "university_life").order("created_at", { ascending: false }).limit(1).single();
  expect(Object.keys(data!.scores as object).sort()).toEqual(["initiative", "risk_taking"]);
});

test("A3: the portrait reaches the student after release, marked by what was told and what was measured", async ({ page }) => {
  test.setTimeout(150_000);
  const c = await clientFor(COUNSELLOR, PW);
  await c.from("compass_releases").delete().eq("student_id", S13);
  await login(page, COUNSELLOR, "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${S13}/compass`);
  await page.getByRole("button", { name: /Build the Compass|Rebuild/ }).click();
  const working = page.getByRole("button", { name: "Reading the results…" }); await expect(working).toBeVisible(); await expect(working).toHaveCount(0, { timeout: 90_000 });
  await page.getByRole("button", { name: "Review and release" }).click();
  const dialog = page.getByRole("dialog"); const told = dialog.getByLabel("They told us: learning", { exact: true });
  await expect(told).toBeVisible();
  await told.fill("You told us you like a seminar more than a lecture.");
  await page.getByRole("button", { name: "Release to student" }).click();
  await expect(page.getByText(/^Released/)).toBeVisible({ timeout: 20_000 });
  const { data: rel } = await c.from("compass_releases").select("content").eq("student_id", S13).order("version", { ascending: false }).limit(1).single();
  const content = rel!.content as { portrait: { text: string }[]; familyPortrait: { text: string; evidence: string[] }[]; portraitEvidence: { id: string }[] };
  expect(content.portraitEvidence.every((e) => /^[IRTOLSP]-/.test(e.id))).toBe(true);
  expect(content.familyPortrait.map((x) => x.text).join(" ")).not.toContain("seminar more than");
  expect(content.familyPortrait.every((x) => !x.evidence.some((e) => e.startsWith("S-")))).toBe(true);
  await asStudent(page); await page.goto("/student/assessments");
  const me = page.getByTestId("portrait");
  await expect(me.getByRole("heading", { name: "Who you are" }).first()).toBeVisible();
  await expect(me.getByText("You told us you like a seminar more than a lecture.")).toBeVisible();
  await expect(me.getByText(/Your answers suggest/).first()).toBeVisible();
  await me.getByText("Where this comes from").click();
  await expect(me.getByText(/University and life answer/).first()).toBeVisible();
});

test("A4: search, track, add with a toast, the right milestone, and Check", async ({ page }) => {
  test.setTimeout(120_000);
  const c = await clientFor(COUNSELLOR, PW); const s = await clientFor(STUDENT, PW);
  const reset = async () => { await c.from("tasks").delete().eq("student_id", S13).not("plan_key", "is", null); await c.from("roadmap_milestones").delete().eq("student_id", S13).eq("template_source", "profile_builder"); await s.from("opportunity_tracking").delete().eq("student_id", S13); };
  await reset();
  await asStudent(page); await page.goto("/student/builder");
  await expect(page.getByTestId("based-on")).toContainText(/your University & life answers \(you want to live in a big city/);
  await page.getByRole("link", { name: "Browse everything" }).click();
  await page.getByLabel("Search opportunities").fill("paper psychology");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Write a paper on Psychology" }) });
  await expect(card).toBeVisible(); await expect(card.getByRole("link", { name: /Sign up/ })).toHaveCount(0);
  await card.getByRole("button", { name: /^Interested/ }).click();
  await expect.poll(async () => (await s.from("opportunity_tracking").select("status")).data).toEqual([{ status: "interested" }]);
  await card.getByRole("button", { name: /^Add to my plan/ }).click();
  const toast = page.getByRole("status", { name: "Confirmation" });
  await expect(toast).toContainText(/Added to your roadmap under (Autumn|Spring) of Grade 11|Added to your roadmap under Summer before Grade 12/, { timeout: 1500 });
  const named = (await toast.locator("em").textContent())!;
  await expect.poll(async () => (await s.from("tasks").select("title, status, roadmap_milestones(title)").not("plan_key", "is", null)).data).toEqual([{ title: "Write a paper on Psychology", status: "not_started", roadmap_milestones: { title: named } }]);
  await toast.getByRole("link", { name: "View or move" }).click();
  await expect(page.getByRole("heading", { name: named })).toBeVisible();
  await page.getByRole("button", { name: "Check Write a paper on Psychology" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Waiting for counsellor review").first()).toBeVisible();
  const { data: t } = await s.from("tasks").select("id, status, confirmed_by").not("plan_key", "is", null).single();
  expect(t).toMatchObject({ status: "pending_review", confirmed_by: null });
  expect((await s.from("tasks").update({ status: "complete" }).eq("id", t!.id).select("id")).data ?? []).toEqual([]); // tick-then-confirm holds
  await reset();
});
test("A4: the filter finds only what it says, and a registered entry links out", async ({ page }) => {
  await asStudent(page); await page.goto("/student/builder/browse");
  await page.getByLabel("Type", { exact: true }).selectOption("event");
  await expect(page.getByRole("heading", { name: "Gresham College lectures" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Sign up on the official page/ }).first()).toHaveAttribute("target", "_blank");
  await page.getByLabel("Open to students in India").check();
  await expect(page.getByRole("heading", { name: "LSE public events" })).toHaveCount(0);
});

test("A5: the student previews, the counsellor approves, then the approved PDF downloads", async ({ page }) => {
  test.setTimeout(150_000);
  const c = await clientFor(COUNSELLOR, PW); const s = await clientFor(STUDENT, PW); const url = `/api/profile-plan/${S13}`;
  await asStudent(page);
  const preview = await page.request.get(url);
  expect(preview.status()).toBe(200); expect((await preview.body()).subarray(0, 5).toString()).toBe("%PDF-"); expect(preview.headers()["content-disposition"]).toContain("preview");
  // A student cannot approve their own plan.
  expect((await s.from("profile_plan_versions").insert({ student_id: S13, term: "Autumn 2026", snapshot: {}, content_hash: "x", approved_by: S13 })).error).not.toBeNull();
  // Something in the plan changes, so there is always a version left to approve.
  const { data: p } = await c.from("student_profiles").select("hobbies").eq("user_id", S13).single();
  await c.from("student_profiles").update({ hobbies: ["Chess", `Run ${Date.now()}`] }).eq("user_id", S13);
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/plan`);
    await page.getByRole("button", { name: "Approve this version" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("Approved, up to date")).toBeVisible({ timeout: 20_000 });
    const { data: v } = await s.from("profile_plan_versions").select("id, term, snapshot").order("approved_at", { ascending: false }).limit(1).single();
    expect(JSON.stringify(v!.snapshot)).not.toMatch(/QUOKKA|counsellor-only/i);
    expect((await c.from("profile_plan_versions").update({ term: "x" }).eq("id", v!.id).select("id")).data ?? []).toEqual([]); // dated copies never change
    await asStudent(page); await page.goto("/student/builder");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download my Profile Plan" }).click()]);
    expect(dl.suggestedFilename()).toMatch(/^Compass-Tester-Profile-Plan-.*\d\.pdf$/);
    // Someone else's plan, approved or not, does not exist for another student or a parent.
    for (const [who, home] of [["rls-student2@epicenter-test.dev", "/student/**"], ["s13-parent-other@epicenter-test.dev", "/parent"]] as const) {
      await page.context().clearCookies(); await page.goto("/login"); await page.fill("#email", who); await page.fill("#password", PW); await page.click('button[type="submit"]'); await page.waitForURL(home.startsWith("/student") ? /student|onboarding/ : /parent/);
      expect((await page.request.get(url)).status()).toBe(404); expect((await page.request.get(`${url}?version=${v!.id}`)).status()).toBe(404);
    }
  } finally { await c.from("student_profiles").update({ hobbies: p!.hobbies }).eq("user_id", S13); }
});

test("A6: a student records a meeting with consent, edits the draft, and shares it", async ({ page }) => {
  test.setTimeout(90_000);
  const summary = `STAGE15 voice ${Date.now()}`; const c = await clientFor(COUNSELLOR, PW);
  await page.route("**/api/voice", (r) => r.fulfill({ json: { draft: { transcript: "t", summary, decisions: [], actionItems: [], sensitive: ["A family matter"] }, note: summary } }));
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const ctx = new AudioContext(); const osc = ctx.createOscillator(); const out = ctx.createMediaStreamDestination(); osc.connect(out); osc.start(); return out.stream; }; });
  try {
    await asStudent(page); await page.goto("/student/notes");
    await expect(page.getByRole("button", { name: /Hold to dictate/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Record meeting" }).click();
    await expect(page.getByRole("dialog")).toContainText("never store");
    await page.getByRole("button", { name: /told my counsellor/ }).click();
    await expect(page.getByText("Recording", { exact: false }).first()).toBeVisible(); await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Stop and summarise" }).click();
    await expect(page.getByLabel("Add an update")).toHaveValue(summary);
    await expect(page.getByText("A family matter")).toBeVisible();
    expect((await c.from("notes").select("id").eq("final_text", summary)).data).toEqual([]); // nothing saved yet
    await page.getByRole("button", { name: "Share update" }).click();
    await expect(page.getByLabel("Add an update")).toHaveValue("", { timeout: 15_000 });
    const { data } = await c.from("notes").select("visibility, type, ai_cleaned, raw_text, recording_consent_at").eq("final_text", summary).single();
    expect(data).toMatchObject({ visibility: "shared", type: "student_update", ai_cleaned: true }); expect(data!.recording_consent_at).not.toBeNull(); expect(data!.raw_text).not.toContain("family matter");
    await page.unrouteAll();
    const post = (multipart: Record<string, unknown>) => page.request.post("/api/voice", { multipart: { mode: "meeting", consent: "true", audio: { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.from("x") }, ...multipart } as never });
    expect((await post({ studentId: "60000000-0000-0000-0000-000000000001" })).status()).toBe(403); // not their meeting
    expect((await post({ studentId: S13, consent: "false" })).status()).toBe(400); // no consent, no processing
  } finally { await c.from("notes").delete().eq("student_id", S13).like("final_text", "STAGE15 voice%"); }
});

test("A7: achievements and predicted grades are added, and reach the plan", async ({ page }) => {
  test.setTimeout(90_000);
  const c = await clientFor(COUNSELLOR, PW); const title = "National Sociology Essay Prize";
  await c.from("achievements").delete().eq("student_id", S13);
  try {
    await asStudent(page); await page.goto("/student/profile");
    await page.getByRole("button", { name: "Add an achievement" }).click();
    const d = page.getByRole("dialog"); await d.getByLabel("Title").fill(title); await d.getByLabel("Level").selectOption("national"); await d.getByLabel("Date").fill("2026-05-02"); await d.getByRole("button", { name: "Save" }).click();
    // Stage 16: the Journey card lists achievements too, so look inside the Achievements card.
    await expect(page.locator("#achievements").getByText(title)).toBeVisible(); await expect(d).toHaveCount(0);
    await page.getByRole("button", { name: "Edit predicted grades" }).click();
    await d.getByLabel("Economics HL").fill("6"); await d.getByRole("button", { name: "Save" }).click(); await expect(d).toHaveCount(0);
    await page.goto("/student/builder");
    await expect(page.getByTestId("based-on")).toContainText("IB Economics HL predicted 6"); await expect(page.getByTestId("based-on")).toContainText(`1 achievement (including ${title})`);
    const other = await clientFor("rls-student2@epicenter-test.dev", PW); const parent = await clientFor("s13-parent-other@epicenter-test.dev", PW);
    for (const x of [other, parent]) { expect((await x.from("achievements").select("id").eq("student_id", S13)).data).toEqual([]); expect((await x.from("achievements").insert({ student_id: S13, title: "Planted", level: "school" })).error).not.toBeNull(); }
  } finally { await c.from("achievements").delete().eq("student_id", S13); }
});

test("A8: universities rank on opening, name their sources, and the city preference moves them", async ({ page }) => {
  test.setTimeout(120_000);
  const s = await clientFor(STUDENT, PW); const c = await clientFor(COUNSELLOR, PW);
  // Two finished attempts that differ in one thing only: where they want to live.
  const take = async (setting: string) => {
    const { data: open } = await s.from("assessment_attempts").select("id").eq("assessment_id", "university_life-v1").eq("status", "in_progress").maybeSingle();
    const id = (open ?? (await s.from("assessment_attempts").insert({ student_id: S13, assessment_id: "university_life-v1" }).select("id").single()).data)!.id as string;
    const { data: items } = await s.from("assessment_items").select("id, section, options").eq("assessment_id", "university_life-v1");
    const a: Record<string, string> = { setting, size: "any", region: "uk", climate: "any", teaching: "mixed", breadth: "single", budget: "unsure", social: "societies", venture: "no", work: "internships" };
    await s.from("assessment_responses").upsert(items!.map((i) => ({ attempt_id: id, item_id: i.id, value: a[i.section as string] ?? "3" })));
    expect((await s.rpc("complete_assessment", { target: id })).error).toBeNull();
  };
  const ranking = async () => {
    await page.goto("/student/universities");
    await expect(page.getByTestId("reco-basis")).toContainText("Based on:", { timeout: 20_000 });
    let last = ""; await expect.poll(async () => { const now = (await page.getByTestId("university-list").locator("a[href*='/universities/']").allTextContents()).join("|"); const same = now === last && now.length > 0; last = now; return same; }, { timeout: 15_000, intervals: [1500] }).toBe(true);
    return last.split("|");
  };
  await take("big_city"); await asStudent(page); const city = await ranking();
  await expect(page.getByTestId("reco-basis")).toContainText("you want to live in a big city"); await expect(page.getByTestId("reco-basis")).not.toContainText(/private|counsellor-only/);
  await take("small_town"); const town = await ranking();
  expect(town).not.toEqual(city); expect(town.findIndex((x) => x.includes("St Andrews"))).toBeLessThan(city.findIndex((x) => x.includes("St Andrews")));
  const { data } = await s.from("recommendation_runs").select("results").single();
  const seen = new Set((data!.results as { trace?: object }[]).flatMap((r) => Object.keys(r.trace ?? {})));
  for (const k of ["life", "profile", "grades"]) expect([...seen]).toContain(k);
  await take("big_city");
  void c;
});

test("B1: the counsellor is greeted by their full first name", async ({ page }) => {
  await login(page, COUNSELLOR, "/counsellor/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Good day, Rohan", exact: true })).toBeVisible();
});

test("B2: each student appears once in Overdue, and opens to their items", async ({ page }) => {
  const c = await clientFor(COUNSELLOR, PW); const mark = "STAGE15 overdue";
  await c.from("tasks").delete().eq("student_id", S13).like("title", `${mark}%`);
  await c.from("tasks").insert([["one", 400], ["two", 390], ["three", 5]].map(([n, d]) => ({ student_id: S13, title: `${mark} ${n}`, due_date: new Date(Date.now() - Number(d) * 86_400_000).toISOString().slice(0, 10), status: "not_started", assignee: "student", category: "other" })));
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard");
    const card = page.getByRole("region", { name: "Overdue" }); const row = card.locator("summary").filter({ hasText: "Compass Tester" });
    await expect(row).toHaveCount(1); await expect(row).toContainText("400 days overdue"); await expect(row).toContainText("3");
    const names = await card.locator("summary > span:first-child").allTextContents(); expect(new Set(names).size).toBe(names.length);
    await expect(card.getByText(`${mark} two`)).toBeHidden(); await row.click(); await expect(card.getByText(`${mark} two`)).toBeVisible();
    await card.getByRole("link", { name: new RegExp(`${mark} one`) }).click(); await expect(page).toHaveURL(new RegExp(`/students/${S13}/roadmap`));
  } finally { await c.from("tasks").delete().eq("student_id", S13).like("title", `${mark}%`); }
});

test("B3: missing parts of a profile are named, counted and linked to where they're fixed", async ({ page }) => {
  const c = await clientFor(COUNSELLOR, PW); const { data: before } = await c.from("student_profiles").select("intended_major, career_interest").eq("user_id", S13).single();
  await c.from("student_profiles").update({ career_interest: null }).eq("user_id", S13); await c.from("achievements").delete().eq("student_id", S13);
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}`);
    const panel = page.getByRole("region", { name: "Missing from profile" });
    await expect(panel.getByRole("link", { name: /No achievements/ })).toHaveAttribute("href", /#achievements$/);
    await expect(panel.getByText(/No University & life answers/)).toHaveCount(0); await expect(page.getByText(/^\d+%$/)).toBeVisible();
    await panel.getByRole("link", { name: /No career interest/ }).click();
    const d = page.getByRole("dialog"); await expect(d).toBeVisible(); await d.getByLabel(/career/i).fill("Social research"); await d.getByRole("button", { name: /save/i }).click();
    await expect(d).toHaveCount(0, { timeout: 15_000 }); await expect(panel.getByRole("link", { name: /No career interest/ })).toHaveCount(0);
  } finally { await c.from("student_profiles").update(before!).eq("user_id", S13); }
});

test("B4: the counsellor reads who the student is above the scores, in the third person", async ({ page }) => {
  await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/compass`);
  const p = page.getByTestId("portrait"); await expect(p.getByRole("heading", { name: "Who they are" }).first()).toBeVisible();
  const prose = (await p.locator("p").allInnerTexts()).join(" "); expect(prose.replace(/"[^"]*"/g, "")).not.toMatch(/\b(you|your)\b/i); expect(prose).toContain("told us"); expect(prose).toContain("suggest");
  const [a, b] = await Promise.all([p.boundingBox(), page.getByRole("heading", { name: "Interests", exact: true }).boundingBox()]); expect(a!.y).toBeLessThan(b!.y);
  await expect(page.getByRole("heading", { name: "For your next meeting" })).toBeVisible();
});

test("B5: a custom item lands on the roadmap with a toast, can be checked, and can be saved for the school", async ({ page }) => {
  test.setTimeout(90_000);
  const title = `STAGE15 bottle house ${Date.now()}`; const c = await clientFor(COUNSELLOR, PW); const s = await clientFor(STUDENT, PW);
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/plan`);
    await page.getByRole("button", { name: "Add to plan" }).click(); const d = page.getByRole("dialog");
    await expect(d.getByLabel("Search opportunities")).toBeVisible(); await d.getByRole("tab", { name: "Custom item" }).click();
    await d.getByLabel("Title").fill(title); await d.getByLabel("Description").fill("Counts towards CAS and community impact."); await d.getByLabel("Counts towards").selectOption("CAS"); await d.getByLabel("Timeframe").selectOption("summer"); await d.getByLabel(/Save to our school/).check();
    await d.getByRole("button", { name: "Add to roadmap" }).dblclick();
    await expect(page.getByRole("status", { name: "Confirmation" })).toContainText("Summer before Grade 12", { timeout: 15_000 }); await expect(page.getByRole("status", { name: "Confirmation" })).toContainText("saved to the school list");
    const { data } = await s.from("tasks").select("title, status, vertical, ib_link, description, roadmap_milestones(title)").eq("title", title);
    expect(data).toEqual([{ title, status: "not_started", vertical: "community_impact", ib_link: "CAS", description: "Counts towards CAS and community impact.", roadmap_milestones: { title: "Summer before Grade 12" } }]);
    expect((await s.from("opportunities").select("scope, status, source_url").eq("title", title)).data).toEqual([{ scope: "school", status: "approved", source_url: null }]);
    await asStudent(page); await page.goto("/student/roadmap"); await expect(page.getByText("Counts towards CAS and community impact.")).toBeVisible();
    await page.getByRole("button", { name: `Check ${title}` }).click(); await page.getByRole("button", { name: "Submit for review" }).click();
    await expect.poll(async () => (await s.from("tasks").select("status").eq("title", title).single()).data?.status).toBe("pending_review");
    const c2 = await clientFor("rls-counsellor2@epicenter-test.dev", PW); expect((await c2.from("tasks").insert({ student_id: S13, title: "x", plan_key: "custom:x", status: "not_started", assignee: "student", category: "ec" })).error).not.toBeNull();
  } finally { await c.from("tasks").delete().eq("student_id", S13).like("title", "STAGE15 bottle%"); await c.from("roadmap_milestones").delete().eq("student_id", S13).eq("template_source", "profile_builder"); await c.from("opportunities").update({ status: "rejected" }).like("title", "STAGE15 bottle%"); }
});

test("B6: the counsellor drafts a roadmap, edits it, and only the approved tasks reach the student", async ({ page }) => {
  test.setTimeout(150_000);
  const c = await clientFor(COUNSELLOR, PW); const s = await clientFor(STUDENT, PW); const SECRET = "QUOKKAPRIVATE finances are fragile";
  const clean = async () => { await c.from("tasks").delete().eq("student_id", S13).like("plan_key", "draft:%"); await c.from("roadmap_milestones").delete().eq("student_id", S13).like("title", "Summer before Grade 12%"); await c.from("roadmap_drafts").update({ status: "discarded" }).eq("student_id", S13).eq("status", "draft"); };
  await clean(); const { data: note } = await c.from("notes").insert({ student_id: S13, visibility: "private", type: "meeting", final_text: SECRET, raw_text: SECRET }).select("id").single();
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/roadmap`);
    await page.getByRole("button", { name: "Help me generate a roadmap" }).click(); const d = page.getByRole("dialog");
    await d.getByLabel("What should it cover?").fill("Generate a roadmap for this student's summer"); await d.getByRole("button", { name: "Draft it" }).click();
    const panel = page.getByTestId("roadmap-draft"); await expect(panel).toBeVisible({ timeout: 60_000 }); await expect(panel).toContainText("Summer before Grade 12");
    expect((await s.from("roadmap_drafts").select("id")).data).toEqual([]); expect((await s.from("tasks").select("id").like("plan_key", "draft:%")).data).toEqual([]);
    const { data: row } = await c.from("roadmap_drafts").select("draft").eq("student_id", S13).eq("status", "draft").single(); expect(JSON.stringify(row!.draft)).toContain("QUOKKAPRIVATE"); // the counsellor's own context
    const tasks = panel.getByLabel("Task", { exact: true }); const n = await tasks.count(); expect(n).toBeGreaterThanOrEqual(3);
    await tasks.first().fill("STAGE15 edited by the counsellor"); await panel.getByRole("checkbox").last().uncheck();
    await panel.getByRole("button", { name: `Review and approve ${n - 1}` }).click(); await page.getByRole("button", { name: "Approve and add" }).dblclick();
    await expect(panel).toHaveCount(0, { timeout: 20_000 });
    const { data: got } = await s.from("tasks").select("title, status, description").like("plan_key", "draft:%");
    expect(got).toHaveLength(n - 1); expect(got!.every((t) => t.status === "not_started")).toBe(true); expect(got!.map((t) => t.title)).toContain("STAGE15 edited by the counsellor"); expect(JSON.stringify(got)).not.toContain("QUOKKA");
    await asStudent(page); await page.goto("/student/roadmap"); await expect(page.getByText("STAGE15 edited by the counsellor").first()).toBeVisible(); expect(await page.content()).not.toContain("QUOKKA");
  } finally { await c.from("notes").delete().eq("id", note!.id); await clean(); }
});
test("B6: it refuses to write a student's work, before any AI is called", async ({ page }) => {
  const c = await clientFor(COUNSELLOR, PW); const count = async () => (await c.from("roadmap_drafts").select("id", { count: "exact", head: true }).eq("student_id", S13)).count;
  const before = await count(); await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/roadmap`);
  await page.getByRole("button", { name: "Help me generate a roadmap" }).click(); const d = page.getByRole("dialog");
  for (const ask of ["Write the UCAS personal statement for this student", "Make a roadmap, then write the first paragraph of the Common App essay"]) { await d.getByLabel("What should it cover?").fill(ask); await d.getByRole("button", { name: "Draft it" }).click(); await expect(d.getByRole("alert")).toContainText("can't write essays, personal statements or papers"); }
  expect(await count()).toBe(before);
  const s = await clientFor(STUDENT, PW); expect((await s.from("roadmap_drafts").insert({ student_id: S13, request: "x", draft: {}, created_by: S13 })).error).not.toBeNull();
});

test("B7: what the student wants, and recommendations with reasons, on their own tab", async ({ page }) => {
  await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/universities`);
  const wants = page.getByRole("region", { name: "What Compass wants" }); await expect(wants.getByText("Big city")).toBeVisible(); await expect(wants.getByText("Single-subject")).toBeVisible();
  const pill = wants.getByRole("listitem").first(); expect(await pill.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(237, 192, 1)"); await expect(pill.locator("svg")).toHaveCount(1);
  await expect(page.getByRole("tab", { name: "Recommendations" })).toHaveAttribute("aria-selected", "true"); await expect(page.getByTestId("reco-basis")).toContainText("Based on:", { timeout: 20_000 });
  await page.getByRole("tab", { name: "All universities" }).click(); await expect(page.getByTestId("reco-basis")).toHaveCount(0); const { count: profiles } = await (await clientFor(COUNSELLOR, PW)).from("university_profiles").select("university_id", { count: "exact", head: true }); await expect(page.getByTestId("university-list").locator(":scope > li")).toHaveCount(profiles!);
});

test("B8: the Applications Centre shows each student once, with the split, and opens to the list", async ({ page }) => {
  const c = await clientFor(COUNSELLOR, PW); const made: string[] = []; const entries: string[] = [];
  for (const [u, country] of [["STAGE15 Uni A", "United Kingdom"], ["STAGE15 Uni B", "United States"], ["STAGE15 Uni C", "Singapore"]]) {
    const { data: e } = await c.from("shortlist_entries").insert({ student_id: S13, university_name: u, country, status: "approved", suggested_by: "counsellor", deadline: "2030-01-15" }).select("id").single(); entries.push(e!.id as string);
    const { data: a } = await c.from("applications").insert({ student_id: S13, shortlist_entry_id: e!.id, status: "preparing" }).select("id").single(); made.push(a!.id as string);
  }
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto("/counsellor/applications");
    const list = page.getByTestId("application-center"); const row = list.locator("summary").filter({ hasText: "Compass Tester" });
    await expect(row).toHaveCount(1); await expect(row).toContainText("3 colleges"); await expect(row).toContainText("UCAS 1 · Common App 1 · Other 1"); await expect(row).toContainText("15 Jan 2030"); await expect(row).toContainText("3 preparing");
    const names = await list.locator("summary > span:first-child").allTextContents(); expect(new Set(names).size).toBe(names.length);
    await expect(page.getByText("STAGE15 Uni B")).toBeHidden(); await row.click(); await expect(page.getByText("STAGE15 Uni B")).toBeVisible();
  } finally { await c.from("applications").delete().in("id", made); await c.from("shortlist_entries").delete().in("id", entries); }
});

test("B9: reports are uploaded by year with versions, private until shared, and letters never leave the team", async ({ page }) => {
  test.setTimeout(120_000);
  const title = `STAGE15 predictions ${Date.now()}`; const c = await clientFor(COUNSELLOR, PW); const s = await clientFor(STUDENT, PW); const other = await clientFor("rls-counsellor2@epicenter-test.dev", PW); const parent = await clientFor("s13-parent-other@epicenter-test.dev", PW);
  const pdf = { name: "r.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") };
  await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.goto("/counsellor/reports");
  await expect(page.getByText("LMS: Not connected")).toBeVisible(); await page.getByRole("link", { name: /Compass Tester/ }).click();
  const up = async () => { await page.getByRole("button", { name: "Upload a report" }).click(); const d = page.getByRole("dialog"); await d.getByLabel("Kind").selectOption("predicted_grades"); await d.getByLabel("Title").fill(title); await d.getByLabel(/^File/).setInputFiles(pdf); await d.getByRole("button", { name: "Upload", exact: true }).click(); await expect(d).toHaveCount(0, { timeout: 20_000 }); };
  await up(); await page.waitForTimeout(3200); await up();
  await expect(page.getByLabel(`Share with student: ${title}, version 2`)).toBeVisible({ timeout: 15_000 });
  const { data: rows } = await c.from("student_reports").select("id, version, storage_path").eq("title", title).order("version"); expect(rows!.map((r) => r.version)).toEqual([1, 2]);
  const reads = async (x: typeof c) => ({ row: ((await x.from("student_reports").select("id").eq("title", title)).data ?? []).length, file: Boolean((await x.storage.from("student-reports").createSignedUrl(rows![1]!.storage_path, 60)).data?.signedUrl) });
  for (const x of [s, other, parent]) expect(await reads(x)).toEqual({ row: 0, file: false });
  await page.getByLabel(`Share with student: ${title}, version 2`).check(); await expect.poll(async () => reads(s)).toEqual({ row: 1, file: true }); expect(await reads(other)).toEqual({ row: 0, file: false });
  expect((await c.from("student_reports").update({ title: "changed" }).eq("id", rows![0]!.id)).error).not.toBeNull();
  const letter = { student_id: S13, academic_year: "2026-27", kind: "recommendation", title: "STAGE15 letter", storage_path: `${S13}/stage15-${Date.now()}.pdf`, uploaded_by: "33333333-3333-3333-3333-333333333333" };
  expect((await c.from("student_reports").insert({ ...letter, shared_with_student: true })).error).not.toBeNull();
  expect((await other.from("student_reports").insert({ ...letter, uploaded_by: "44444444-4444-4444-4444-444444444444" })).error).not.toBeNull();
  await asStudent(page); await page.goto("/student/profile"); await expect(page.getByText("School reports")).toBeVisible();
  await c.from("student_reports").update({ shared_with_student: false }).eq("student_id", S13);
});

test("B10: the archive holds a brief only with consent, can hide the name, and is closed to everyone but staff", async ({ page }) => {
  test.setTimeout(90_000);
  const name = `STAGE15 Graduate ${Date.now()}`; const c = await clientFor(COUNSELLOR, PW);
  try {
    await login(page, COUNSELLOR, "/counsellor/dashboard"); await page.locator("aside nav").getByRole("link", { name: "Graduates Archive" }).click(); await expect(page.getByRole("heading", { name: "Graduates Archive" })).toBeVisible();
    await page.getByRole("button", { name: "Add a graduate" }).click(); const d = page.getByRole("dialog"); await d.getByLabel("Full name").fill(name); await d.getByLabel("Graduated").fill("2026"); await d.getByLabel("University").fill("UCL"); await d.getByLabel("Course").fill("Political Science"); await d.getByLabel("Or a link to it").fill("https://example.com/brief");
    await d.getByRole("button", { name: "Save" }).click(); await expect(d.getByRole("alert")).toContainText("Record their consent");
    await d.getByLabel(/They agreed/).check(); await d.getByLabel("Date").fill("2026-11-20"); await d.getByRole("button", { name: "Save" }).click(); await expect(d).toHaveCount(0, { timeout: 15_000 });
    await page.getByRole("link", { name: new RegExp(name) }).click(); await expect(page.getByText("Consent recorded 20 Nov 2026")).toBeVisible(); await expect(page.getByRole("link", { name: "Open brief" })).toHaveAttribute("href", "https://example.com/brief");
    await page.getByRole("button", { name: "Edit" }).click(); await d.getByLabel("Show without their name").check(); await d.getByRole("button", { name: "Save" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Graduate, class of 2026" })).toBeVisible({ timeout: 15_000 });
    expect((await c.from("graduates").insert({ school_id: "5c000000-0000-0000-0000-000000000001", full_name: "STAGE15 x", graduation_year: 2026, brief_url: "https://example.com/x" })).error).not.toBeNull();
    for (const who of [STUDENT, "s13-parent-other@epicenter-test.dev", "s13-admin@epicenter-test.dev"]) expect((await (await clientFor(who, PW)).from("graduates").select("id")).data).toEqual([]);
  } finally { await c.from("graduates").delete().like("full_name", "STAGE15%"); }
});
