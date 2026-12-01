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
