import { test, expect, type Page } from "@playwright/test";
import { clientFor, CREDS } from "../support/db";

test.describe.configure({ mode: "serial" });
const PW = "Test-Passw0rd!"; const S13 = "13000000-0000-0000-0000-000000000001";
async function login(page: Page, email: string, home: string) {
  await page.context().clearCookies(); await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click('button[type="submit"]'); await page.waitForURL(`**${home}`);
}
async function ensureTestTaken() {
  const s = await clientFor("s13-student@epicenter-test.dev", PW);
  const { data } = await s.from("assessment_attempts").select("id").eq("status", "complete").limit(1);
  if (data?.length) return;
  const { data: a } = await s.from("assessment_attempts").insert({ student_id: S13, assessment_id: "reasoning-v1" }).select("id").single();
  await s.rpc("complete_assessment", { target: a!.id });
}
test("the builder is locked until one test is done", async ({ page }) => {
  const s = await clientFor(CREDS.student.email, CREDS.student.password);
  expect((await s.from("assessment_attempts").select("id").eq("status", "complete")).data).toEqual([]);
  await login(page, CREDS.student.email, "/student/home");
  await page.goto("/student/builder");
  await expect(page.getByRole("heading", { name: "Your plan starts with one test" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Take your first test" })).toHaveAttribute("href", "/student/assessments");
  await expect(page.getByRole("region", { name: "Now" })).toHaveCount(0);
});
test("a dated, reasoned plan; accepting puts it on the roadmap as not started", async ({ page }) => {
  test.setTimeout(120_000);
  await ensureTestTaken();
  const c = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  await c.from("plan_overrides").delete().eq("student_id", S13);
  await c.from("tasks").delete().eq("student_id", S13).not("plan_key", "is", null);
  await login(page, "s13-student@epicenter-test.dev", "/student/home");
  await page.goto("/student/builder");
  await expect(page.getByText(/^Grade 11 · /)).toBeVisible();
  for (const h of ["Academics", "Co-curriculars", "Super-curriculars", "Extracurriculars", "Community impact"]) await expect(page.getByText(h, { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Why this, for you").first()).toBeVisible();
  const add = page.getByRole("button", { name: /^Add to my plan/ }).first();
  const title = (await add.innerText()).replace(/^Add to my plan\s*:?\s*/, "") || (await add.textContent())!.replace(/^Add to my plan: /, "");
  await add.click();
  await expect(page.getByText("On your roadmap")).toBeVisible({ timeout: 20_000 });
  // The card updates at once; the row itself must follow.
  await expect.poll(async () => (await c.from("tasks").select("title, status").eq("student_id", S13).not("plan_key", "is", null)).data).toEqual([{ title, status: "not_started" }]);
  await page.goto("/student/roadmap");
  await expect(page.getByText(title).first()).toBeVisible();
});
test("the counsellor pins, removes, restores and adds; the report is released after review", async ({ page }) => {
  test.setTimeout(180_000);
  const c = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const s = await clientFor("s13-student@epicenter-test.dev", PW);
  await c.from("monthly_reports").update({ status: "draft" }).eq("student_id", S13);
  await login(page, CREDS.counsellor.email, "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${S13}/plan`);
  const label = async (l: ReturnType<typeof page.getByRole>, verb: RegExp) => (await l.textContent())!.replace(verb, "").trim();
  const pin = page.getByRole("button", { name: /^Pin / }).first(); const pinned = await label(pin, /^Pin /);
  await pin.click(); await expect(page.getByRole("button", { name: `Unpin ${pinned}`, exact: true })).toBeVisible({ timeout: 20_000 });
  const rm = page.getByRole("button", { name: /^Remove / }).last(); const gone = await label(rm, /^Remove /);
  await rm.click(); await expect(page.getByRole("button", { name: `Remove ${gone}`, exact: true })).toHaveCount(0, { timeout: 20_000 });
  await page.getByText(/^Removed from this plan/).click(); await page.getByRole("button", { name: /^Restore/ }).first().click();
  await expect(page.getByText(/^Removed from this plan/)).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole("button", { name: "Add to plan" }).click();
  await page.getByRole("dialog").getByLabel("Search opportunities").fill("SeasonWatch"); await page.getByRole("button", { name: "Add SeasonWatch" }).click();
  await expect(page.getByText("Added by counsellor")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: /Draft this month|Redraft/ }).click();
  await expect(page.getByRole("button", { name: "Drafting…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Drafting…" })).toHaveCount(0, { timeout: 60_000 });
  const month = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 8) + "01";
  expect((await s.from("monthly_reports").select("id").eq("month", month)).data).toEqual([]);
  await page.getByLabel("Report text").first().fill("A steady month. Reviewed by the counsellor.");
  await page.getByRole("button", { name: "Release report" }).first().click();
  await expect.poll(async () => (await s.from("monthly_reports").select("body").eq("month", month)).data?.[0]?.body, { timeout: 20_000 }).toBe("A steady month. Reviewed by the counsellor.");
  await c.from("plan_overrides").delete().eq("student_id", S13);
});
test("a private note never reaches the student's Compass or plan, even when the counsellor builds both", async ({ page }) => {
  test.setTimeout(180_000);
  await ensureTestTaken();
  const SECRET = "QUOKKAPRIVATE wants to leave economics for marine biology";
  const c = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const { data: note } = await c.from("notes").insert({ student_id: S13, visibility: "private", type: "meeting", final_text: SECRET, raw_text: SECRET }).select("id").single();
  try {
    await login(page, CREDS.counsellor.email, "/counsellor/dashboard");
    await page.goto(`/counsellor/students/${S13}/compass`);
    await page.getByRole("button", { name: /Build the Compass|Rebuild/ }).click();
    const working = page.getByRole("button", { name: "Reading the results…" });
    await expect(working).toBeVisible(); await expect(working).toHaveCount(0, { timeout: 90_000 });
    const { data: row } = await c.from("student_compass").select("evidence, student_draft").eq("student_id", S13).order("version", { ascending: false }).limit(1).single();
    expect(JSON.stringify(row!.evidence)).toContain("QUOKKAPRIVATE");
    expect(JSON.stringify(row!.student_draft)).not.toMatch(/QUOKKA|marine/i);
    await page.goto(`/counsellor/students/${S13}/plan`);
    await page.getByRole("button", { name: "Refresh the plan" }).click();
    await expect(page.getByRole("button", { name: "Refresh the plan" })).toBeEnabled({ timeout: 60_000 });
    const s = await clientFor("s13-student@epicenter-test.dev", PW);
    const { data: plan } = await s.from("profile_plans").select("content").single();
    expect(JSON.stringify(plan)).not.toMatch(/QUOKKA|marine/i);
    await login(page, "s13-student@epicenter-test.dev", "/student/home");
    for (const p of ["/student/builder", "/student/assessments"]) { await page.goto(p); expect(await page.content()).not.toMatch(/QUOKKA/); }
  } finally { await c.from("notes").delete().eq("id", note!.id); }
});
