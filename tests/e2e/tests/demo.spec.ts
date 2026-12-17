/// <reference lib="dom" />
import { test, expect, type Page } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { clientFor } from "../support/db";

// The management demo, click by click, as every role, on the production build.
// Fails on any console error or warning, page error, failed request, hydration
// message, or layout shift of 0.05 or more. Soak: npx playwright test demo.spec.ts --repeat-each=20 --workers=1
const PW = "Test-Passw0rd!"; const S13 = "13000000-0000-0000-0000-000000000001"; const PARENT = "s13-parent@epicenter-test.dev";
// DEMO_TZ=Asia/Kolkata runs the browser in another zone and locale: hydration bugs hide there.
if (process.env.DEMO_TZ) test.use({ timezoneId: process.env.DEMO_TZ, locale: "en-IN" });
const CLS_MAX = 0.05;

function watch(page: Page) {
  const problems: string[] = []; let where = "start";
  page.on("console", (m) => { if (/\b429\b/.test(m.text()) && (m.location().url ?? "").includes("/monitoring")) return; if (m.type() === "error" || m.type() === "warning") problems.push(`[${where}] console ${m.type()}: ${m.text().slice(0, 240)}`); });
  page.on("pageerror", (e) => problems.push(`[${where}] page error: ${e.message.slice(0, 240)}`));
  // Stage 16: Sentry throttles our own telemetry (429 from its tunnel) after hundreds of soak page loads.
  // That is the error reporter being rate-limited, not the app, so only that one case is ignored,
  // in the response check below and in the console message the browser logs for it.
  page.on("response", (r) => { if (r.status() === 429 && new URL(r.url()).pathname === "/monitoring") return; if (r.status() >= 400) problems.push(`[${where}] HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
  page.on("requestfailed", (r) => {
    const why = r.failure()?.errorText ?? "";
    // Chromium reports a prefetch or stream dropped by the next navigation, and a consumed RSC stream, as ERR_ABORTED.
    if (why !== "net::ERR_ABORTED") problems.push(`[${where}] request failed: ${why} ${new URL(r.url()).pathname}`);
  });
  return { problems, at: (w: string) => { where = w; } };
}
test("the whole demo runs clean, as every role", async ({ page, browserName }) => {
  test.setTimeout(420_000); test.skip(browserName !== "chromium");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number; __what: string[] }; w.__shift = 0; w.__what = [];
    new PerformanceObserver((l) => { for (const e of (l as PerformanceObserverEntryList).getEntries() as unknown as { hadRecentInput: boolean; value: number; sources?: { node?: Element }[] }[]) if (!e.hadRecentInput) { w.__shift += e.value; w.__what.push(`${e.value.toFixed(3)} ${e.sources?.map((s) => s.node?.tagName + "." + String(s.node?.className ?? "").slice(0, 40)).join(",")}`); } }).observe({ type: "layout-shift", buffered: true } as PerformanceObserverInit);
  });
  const { problems, at } = watch(page);
  const settle = async (name: string) => {
    await page.waitForTimeout(350);
    const s = await page.evaluate(() => { const w = window as unknown as { __shift: number; __what: string[] }; const r = [w.__shift, w.__what.join(" | ")] as const; w.__shift = 0; w.__what = []; return r; });
    if (s[0] >= CLS_MAX) problems.push(`[${name}] layout shift ${s[0].toFixed(3)}: ${s[1].slice(0, 300)}`);
  };
  const c = await clientFor("rls-counsellor1@epicenter-test.dev", PW); const s = await clientFor("s13-student@epicenter-test.dev", PW); const a = await clientFor("s13-admin@epicenter-test.dev", PW); const p = await clientFor(PARENT, PW);
  const { data: { user: cu } } = await c.auth.getUser(); const month = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 8) + "01";
  const unlink = async () => { await c.from("parent_links").delete().eq("student_id", S13); await c.from("parent_invites").update({ revoked_at: new Date().toISOString() }).eq("student_id", S13).is("used_at", null); };
  const login = async (email: string, home: string) => {
    at(`login ${email}`); await page.context().clearCookies(); await page.goto("/login");
    await page.fill("#email", email); await page.fill("#password", PW); await page.click('button[type="submit"]');
    await page.waitForURL(`**${home}`); await expect(page.locator("main h1:visible").first()).toBeVisible(); await settle(`login ${email}`);
  };
  const tab = async (link: string, heading: RegExp | string, scope = page.locator("aside nav")) => { at(link); const nav = scope.getByRole("link", { name: link, exact: true }); await nav.click(); await expect(nav).toHaveAttribute("aria-current", "page", { timeout: 15_000 }); await expect(page.locator("main [role=status][aria-label^=Loading]")).toHaveCount(0, { timeout: 15_000 }); await expect(page.locator("main").getByRole("heading", { name: heading }).first()).toBeVisible({ timeout: 15_000 }); await settle(link); };
  const cand = { title: "Demo walk candidate", organiser: "E2E", type: "competition", subjects: ["economics"], vertical: "academic", effort_hours: 5, registration_url: "https://example.com/", source_url: "https://example.com/", status: "pending", scope: "global", discovered: false };
  const note = `DEMOWALK private ${Date.now()}`; const familyNote = `DEMOWALK family ${Date.now()}`;

  // Known starting state.
  await c.from("plan_overrides").delete().eq("student_id", S13); await c.from("tasks").delete().eq("student_id", S13).not("plan_key", "is", null); await c.from("roadmap_drafts").update({ status: "discarded" }).eq("student_id", S13).eq("status", "draft");
  await c.from("monthly_reports").update({ status: "draft" }).eq("student_id", S13).eq("month", month); await c.from("notes").delete().eq("student_id", S13).like("final_text", "DEMOWALK%");
  await s.from("documents").delete().eq("owner_id", S13); await s.from("documents").insert({ owner_id: S13, storage_path: `${S13}/demo-essay.pdf` });
  const { data: have } = await a.from("opportunities").select("id").eq("title", cand.title).maybeSingle();
  if (have) await a.from("opportunities").update(cand).eq("id", have.id); else await a.from("opportunities").insert(cand);
  // The integration suite leaves an empty Compass on top. Put the newest complete one back on top.
  const { data: cs } = await c.from("student_compass").select("version, evidence, counsellor_content, student_draft, ai_used").eq("student_id", S13).order("version", { ascending: false }).limit(12);
  const whole = cs?.find((x) => (x.counsellor_content as { portrait?: unknown[] }).portrait?.length); expect(whole, "run compass.spec.ts first: no complete Compass on the test student").toBeTruthy();
  if (cs![0]!.version !== whole!.version) await c.from("student_compass").insert({ ...whole, student_id: S13, version: (cs![0]!.version as number) + 1, created_by: cu!.id });
  await unlink(); const token = randomBytes(32).toString("base64url");
  await c.from("parent_invites").insert({ student_id: S13, email: PARENT, token_hash: createHash("sha256").update(token).digest("hex"), created_by: cu!.id }); await p.rpc("accept_parent_invite", { token }); await p.rpc("give_parent_consent", { student: S13, consent_version: (await p.from("consent_texts").select("version").eq("active", true).single()).data!.version });
  try {
    // 0:00 Student: assessments, 3:00 Profile Builder.
    await login("s13-student@epicenter-test.dev", "/student/home");
    await tab("Assessments", "Assessments");
    at("my answers"); await page.getByRole("link", { name: /^See my answers/ }).first().click(); await expect(page.getByRole("heading", { name: /: your answers$/ })).toBeVisible({ timeout: 15_000 }); await settle("my answers");
    await tab("Profile Builder", "Profile Builder"); await expect(page.locator("#plan-pdf")).toBeVisible({ timeout: 15_000 }); await settle("plan pdf card");
    at("browse"); await page.getByRole("link", { name: "Browse everything" }).click(); await expect(page.getByLabel("Search opportunities")).toBeVisible({ timeout: 15_000 }); await settle("browse");
    await page.getByLabel("Search opportunities").fill("write a paper"); await expect(page.getByRole("heading", { name: "Write a paper on Economics" })).toBeVisible(); await settle("search");
    at("pdf"); expect((await page.request.get(`/api/profile-plan/${S13}`)).headers()["content-type"]).toBe("application/pdf");
    await tab("Profile Builder", "Profile Builder");
    at("add to plan"); const add = page.getByRole("button", { name: /^Add to my plan/ }).first(); const title = (await add.textContent())!.replace(/^Add to my plan: /, "");
    await add.dblclick(); // a double click must add one thing, once
    await expect(page.getByText("On your roadmap").first()).toBeVisible();
    await expect(page.getByRole("status", { name: "Confirmation" })).toContainText("Added to your roadmap under"); await settle("toast");
    await expect.poll(async () => (await s.from("tasks").select("title").not("plan_key", "is", null)).data).toEqual([{ title }]);
    for (const [l, h] of [["Roadmap", "Your roadmap"], ["Notes", "Notes"], ["Universities", /Find universities/], ["College Shortlist", /./], ["Alumni Network", /./], ["My Application", /./], ["My Calendar", /./], ["My Profile", /./], ["Home", /^Hi /]] as const) await tab(l, h);

    // 1:00 Counsellor: Compass, plan, report, notes.
    await login("rls-counsellor1@epicenter-test.dev", "/counsellor/dashboard");
    for (const [l, h] of [["Students", "Your caseload"], ["Applications Centre", /./], ["Internal Notes", /./], ["Reports", "Reports"], ["Graduates Archive", "Graduates Archive"], ["Opportunities", "Opportunities"], ["Alumni Network", /./], ["Forms", "Forms"], ["My Calendar", /./], ["Dashboard", /^Good day/]] as const) await tab(l, h);
    at("overdue"); const overdue = page.getByRole("region", { name: "Overdue" }).locator("summary").first(); if (await overdue.count()) { await overdue.click(); await settle("overdue"); }
    at("student reports"); await page.locator("aside nav").getByRole("link", { name: "Reports", exact: true }).click(); await page.locator(`main a[href="/counsellor/reports/${S13}"]`).click(); await expect(page.getByRole("button", { name: "Upload a report" })).toBeVisible({ timeout: 15_000 }); await settle("student reports");
    at("open student"); await page.locator("aside nav").getByRole("link", { name: "Students", exact: true }).click(); await page.locator(`main a[href="/counsellor/students/${S13}"]`).first().click();
    await expect(page.getByRole("heading", { name: "Compass Tester", level: 1 })).toBeVisible(); await expect(page.getByText("Profile completion")).toBeVisible(); await settle("open student");
    const tabs = page.locator("main nav").first();
    await tab("Compass", "Strengths", tabs); await expect(page.getByTestId("portrait")).toBeVisible();
    at("based on"); await page.locator("main summary").first().click(); await settle("based on");
    await tab("Plan", "Gap analysis", tabs);
    at("custom item"); await page.getByRole("button", { name: "Add to plan" }).click(); await page.getByRole("tab", { name: "Custom item" }).click(); await expect(page.getByLabel("Counts towards")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0); await settle("custom item");
    at("pin"); const pin = page.getByRole("button", { name: /^Pin / }).first(); const what = (await pin.textContent())!.replace(/^Pin /, ""); await pin.click(); await expect(page.getByRole("button", { name: `Unpin ${what}`, exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: `Unpin ${what}`, exact: true }).click(); await expect(page.getByRole("button", { name: `Pin ${what}`, exact: true })).toBeVisible({ timeout: 15_000 });
    at("report"); await page.getByRole("button", { name: /Draft this month|Redraft/ }).click(); await expect(page.getByRole("button", { name: "Drafting…" })).toBeVisible(); await expect(page.getByRole("button", { name: "Drafting…" })).toHaveCount(0, { timeout: 30_000 });
    await page.getByLabel("Report text").first().fill("A focused month, reviewed by the counsellor."); await page.getByRole("button", { name: "Release report" }).first().click();
    await expect.poll(async () => (await s.from("monthly_reports").select("body").eq("month", month)).data?.[0]?.body).toBe("A focused month, reviewed by the counsellor.");
    await tab("Meeting Notes", /./, tabs).catch(async () => { await expect(page.getByLabel("New meeting note")).toBeVisible(); });
    at("private note"); await page.getByLabel("New meeting note").fill(note); await page.getByRole("radio", { name: "Counsellor only" }).click(); await page.getByRole("button", { name: "Save note" }).dblclick();
    await expect(page.getByRole("listitem").filter({ hasText: note })).toHaveCount(1, { timeout: 15_000 });
    await page.getByLabel("New meeting note").fill(familyNote); await page.getByRole("radio", { name: "Family" }).click(); await page.getByRole("button", { name: "Save note" }).click(); await expect(page.getByRole("listitem").filter({ hasText: familyNote })).toHaveCount(1, { timeout: 15_000 });
    expect((await c.from("notes").select("id").eq("student_id", S13).eq("final_text", note)).data).toHaveLength(1);
    at("roadmap draft"); await tabs.getByRole("link", { name: "Roadmap", exact: true }).click(); await page.getByRole("button", { name: "Help me generate a roadmap" }).click(); await page.getByLabel("What should it cover?").fill("Write the personal statement"); await page.getByRole("button", { name: "Draft it" }).click(); await expect(page.getByRole("dialog").getByRole("alert")).toContainText("can't write essays"); await settle("refusal");
    await page.getByLabel("What should it cover?").fill("Generate a roadmap for this student's summer"); await page.getByRole("button", { name: "Draft it" }).click(); await expect(page.getByTestId("roadmap-draft")).toBeVisible({ timeout: 60_000 }); await page.getByRole("button", { name: "Discard draft" }).click(); await expect(page.getByTestId("roadmap-draft")).toHaveCount(0, { timeout: 20_000 });
    for (const l of ["Roadmap", "Universities", "Shortlist", "Applications", "Documents", "Family", "Overview"]) { at(l); await tabs.getByRole("link", { name: l, exact: true }).click(); await expect(tabs.getByRole("link", { name: l, exact: true })).toHaveAttribute("aria-current", "page"); await expect(page.locator("main [role=status][aria-label^=Loading]")).toHaveCount(0, { timeout: 15_000 }); await settle(l); }

    // 6:15 Epicenter admin: review a candidate.
    await login("s13-admin@epicenter-test.dev", "/admin/opportunities");
    at("approve"); await page.getByRole("button", { name: `Approve ${cand.title}` }).click(); await expect(page.getByText("Approved. Students can now be matched with it.")).toBeVisible({ timeout: 20_000 }); await settle("approve");
    at("add dialog"); await page.getByRole("button", { name: "Add opportunity" }).click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0); await settle("add dialog");

    // 7:00 Parent, then the student's exact preview.
    await login(PARENT, "/parent");
    await expect(page.getByText(familyNote).first()).toBeVisible(); expect(await page.content()).not.toContain(note);
    for (const [l, id] of [["Profile", "family-profile"], ["Compass", "family-compass"], ["Counsellor notes", "family-notes"], ["Dashboard", "family-dashboard"]] as const) { at(`parent ${l}`); await page.getByRole("navigation", { name: "Family" }).getByRole("link", { name: l, exact: true }).click(); await expect(page.getByTestId(id)).toBeVisible({ timeout: 15_000 }); await settle(`parent ${l}`); }
    at("bell"); await page.getByRole("button", { name: /^Notifications/ }).click(); await expect(page.getByRole("dialog", { name: "Notifications" })).toBeVisible(); await page.keyboard.press("Escape"); await settle("bell");
    await login("s13-student@epicenter-test.dev", "/student/home");
    await tab("Family", "What my parents see"); await expect(page.getByText(familyNote).first()).toBeVisible();
    at("share"); await page.getByRole("checkbox", { name: /demo-essay/ }).click(); await expect(page.getByText("Family can see this")).toBeVisible({ timeout: 15_000 }); await settle("share");

    // Impatient clicking: the last click wins, nothing breaks.
    at("rapid navigation"); for (const l of ["Roadmap", "Universities", "Assessments", "Notes", "Profile Builder"]) await page.locator("aside nav").getByRole("link", { name: l, exact: true }).click({ noWaitAfter: true });
    await expect(page.locator("main").getByRole("heading", { name: "Profile Builder", level: 1 })).toBeVisible({ timeout: 15_000 }); await settle("rapid navigation");
  } finally {
    await unlink(); await a.from("opportunities").update({ status: "rejected" }).eq("title", cand.title); await c.from("notes").delete().eq("student_id", S13).like("final_text", "DEMOWALK%"); await s.from("documents").delete().eq("owner_id", S13); await c.from("tasks").delete().eq("student_id", S13).not("plan_key", "is", null);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

// The Graduates Archive as the counsellor will show it: every class year, the one
// real record with its Graduate Brief, and fictional records with no brief at all.
test("graduates archive: real record, brief download, no empty sections", async ({ page, browserName }) => {
  test.setTimeout(120_000); test.skip(browserName !== "chromium");
  const { problems, at } = watch(page); const main = page.locator("main");
  at("login"); await page.goto("/login"); await page.fill("#email", "rls-counsellor1@epicenter-test.dev"); await page.fill("#password", PW); await page.click('button[type="submit"]'); await page.waitForURL("**/counsellor/dashboard");
  at("archive"); await page.goto("/counsellor/graduates"); await expect(main.getByRole("heading", { name: "Graduates Archive", level: 1 })).toBeVisible();
  const filter = main.getByRole("navigation", { name: "Filter by class year" });
  for (const y of [2026, 2025, 2024]) {
    at(`class of ${y}`); await filter.getByRole("link", { name: `Class of ${y}` }).click(); await expect(filter.getByRole("link", { name: `Class of ${y}` })).toHaveAttribute("aria-current", "page");
    const years = await main.locator("li a > span:nth-child(2)").allTextContents(); expect(years.length).toBeGreaterThan(2); expect(new Set(years)).toEqual(new Set([String(y)]));
  }
  await filter.getByRole("link", { name: "All years" }).click(); await expect(filter.getByRole("link", { name: "All years" })).toHaveAttribute("aria-current", "page");
  const empty = /No Graduate Brief yet|no information available|Not recorded/i;
  at("my record"); await main.getByRole("link", { name: /^Aarnav Agrawal/ }).click(); await expect(main.getByRole("heading", { name: "Aarnav Agrawal", level: 1 })).toBeVisible();
  const ucl = main.getByRole("region", { name: "Applications and outcomes" }).getByRole("listitem").filter({ hasText: "University College London (UCL)" });
  await expect(ucl).toContainText("Accepted"); await expect(ucl).toContainText("Firm choice");
  for (const h of ["IB Diploma", "Applications and outcomes", "Activities and research", "Milestones", "Counsellor note", "What worked"]) await expect(main.getByRole("heading", { name: h, level: 2 })).toBeVisible();
  await expect(main.getByText(empty)).toHaveCount(0);
  at("brief"); const dl = main.getByRole("link", { name: "Download Graduate Brief (PDF)" }); await expect(dl).toHaveCount(1);
  const res = await page.request.get((await dl.getAttribute("href"))!); expect(res.status()).toBe(200); expect(res.headers()["content-type"]).toBe("application/pdf");
  const pdf = await res.body(); expect(pdf.subarray(0, 5).toString()).toBe("%PDF-"); expect(pdf.length).toBeGreaterThan(20_000); expect(pdf.subarray(-1024).toString()).toContain("%%EOF");
  for (const name of ["Ira Venkatesh", "Sneha Pillai"]) {
    at(name); await page.goto("/counsellor/graduates"); await main.getByRole("link", { name: new RegExp(`^${name}`) }).click(); await expect(main.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(main.getByRole("heading", { name: "What worked", level: 2 })).toBeVisible(); await expect(main.getByText(empty)).toHaveCount(0);
    await expect(main.getByRole("link", { name: /Graduate Brief|Open brief/ })).toHaveCount(0);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
