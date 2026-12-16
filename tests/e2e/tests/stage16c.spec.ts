import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 16 Agent C: roadmap templates (item 6) and a student asking for a roadmap
// (item 8). Agent C's own fixtures only (packages/db/tests/seed_stage16c_fixtures.sql).
test.describe.configure({ mode: "serial" });
const PW = "Test-Passw0rd!"; const SHOTS = "/private/tmp/claude-501/s16-c";
const COUNSELLOR = "s16c-counsellor@epicenter-test.dev"; const ASHA_EMAIL = "s16c-asha@epicenter-test.dev";
const AMARA = "16c00000-0000-0000-0000-000000000011"; const BILAL = "16c00000-0000-0000-0000-000000000012"; const CHEN = "16c00000-0000-0000-0000-000000000013"; const ASHA = "16c00000-0000-0000-0000-000000000015";
const MARK = "S16C-E2E";
async function login(page: Page, email: string, home: RegExp) {
  await page.context().clearCookies(); await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click('button[type="submit"]'); await page.waitForURL(home);
}
const centred = async (page: Page) => { const box = (await page.getByRole("dialog").boundingBox())!; const vp = page.viewportSize()!; expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(4); };

test.afterAll(async () => {
  const c = await clientFor(COUNSELLOR, PW);
  await c.from("tasks").delete().in("student_id", [AMARA, BILAL, CHEN, ASHA]).not("assignment_id", "is", null);
  await c.from("roadmap_milestones").delete().in("student_id", [AMARA, BILAL, CHEN, ASHA]).like("title", `${MARK}%`);
  await c.from("tasks").delete().eq("student_id", ASHA).like("plan_key", "draft:%");
  await c.from("roadmap_milestones").delete().eq("student_id", ASHA).not("id", "is", null);
  await c.from("roadmap_drafts").update({ status: "discarded" }).eq("student_id", ASHA).eq("status", "draft");
  await c.from("roadmap_requests").update({ status: "declined" }).eq("student_id", ASHA).eq("status", "waiting");
  await c.from("roadmap_templates").update({ archived_at: new Date().toISOString() }).like("title", `${MARK}%`).is("archived_at", null);
});

test("a counsellor builds a template, previews overlaps, gives it to 3 students as 3 copies, then undoes it", async ({ page }) => {
  const c = await clientFor(COUNSELLOR, PW);
  await login(page, COUNSELLOR, /counsellor\/dashboard/);
  await page.getByRole("link", { name: "Roadmap templates" }).click();
  await expect(page.getByRole("heading", { name: "Roadmap templates", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "New template" }).click();

  const title = `${MARK} Grade 11 starter ${Date.now()}`;
  await page.getByLabel("Template name").fill(title);
  await page.getByLabel("Milestone 1 name").fill(`${MARK} Getting started`);
  await page.getByLabel("Task 1 in milestone 1", { exact: true }).fill("Book a first meeting with your counsellor");
  await page.getByLabel("Days until task 1 in milestone 1 is due").fill("7");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Task 2 in milestone 1", { exact: true }).fill(`${MARK} Register for the SAT`);
  await page.getByLabel("Category for task 2 in milestone 1").selectOption("testing");
  await page.getByLabel("Days until task 2 in milestone 1 is due").fill("30");
  await page.getByRole("button", { name: "Create template" }).click();
  await page.waitForURL(/roadmap-templates\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${SHOTS}/template-editor-390.png`, fullPage: true }); await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Assign to students" }).click();
  const d = page.getByRole("dialog"); await centred(page);
  await expect(d.getByText("Dev Elsewhere")).toHaveCount(0); // not on this counsellor's caseload
  await d.getByLabel("Grade").selectOption("11");
  await expect(d.getByRole("list", { name: "Students" }).getByRole("listitem")).toHaveCount(4);
  await d.getByLabel("Section").selectOption("A");
  await d.getByLabel("Select all shown (2)").check();
  await d.getByLabel("Section").selectOption("");
  await d.getByLabel("Chen Template").check();
  await expect(d.getByText("3 chosen")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/assign-choose-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${SHOTS}/assign-choose-390.png` }); await page.setViewportSize({ width: 1280, height: 720 });
  await d.getByRole("button", { name: "Preview" }).click();
  await expect(d.getByRole("heading", { name: "Give this roadmap to 3 students?" })).toBeVisible();
  const preview = d.getByTestId("assign-preview");
  await expect(preview).toContainText("1 student already has overlapping tasks");
  await expect(preview).toContainText("Bilal Template: Book a first meeting with your counsellor");
  await page.screenshot({ path: `${SHOTS}/assign-preview-1440.png` });
  await d.getByRole("button", { name: "Assign roadmap" }).click();
  await expect(d).toBeHidden();

  const { data: t } = await c.from("roadmap_templates").select("id").eq("title", title).single();
  const { data: tasks } = await c.from("tasks").select("student_id, status, assignment_id, title").eq("template_id", t!.id);
  expect(tasks!.filter((x) => x.student_id === AMARA)).toHaveLength(2);
  expect(tasks!.filter((x) => x.student_id === CHEN)).toHaveLength(2);
  expect(tasks!.filter((x) => x.student_id === BILAL).map((x) => x.title)).toEqual([`${MARK} Register for the SAT`]); // overlap left out
  expect(tasks!.every((x) => x.status === "not_started")).toBe(true);
  expect(new Set(tasks!.map((x) => x.assignment_id)).size).toBe(1);

  // Each copy shows on that student's roadmap, and can be edited there.
  await page.goto(`/counsellor/students/${CHEN}/roadmap`);
  await expect(page.getByText(`${MARK} Register for the SAT`)).toBeVisible();

  await page.goto("/counsellor/roadmap-templates");
  const row = page.getByTestId("assignment-row").filter({ hasText: title });
  await expect(row).toContainText("3 students · 5 tasks");
  const h1 = page.getByRole("heading", { name: "Roadmap templates", level: 1 });
  await expect(h1).toBeVisible(); await page.screenshot({ path: `${SHOTS}/templates-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await expect(h1).toBeVisible(); await page.screenshot({ path: `${SHOTS}/templates-390.png`, fullPage: true }); await page.setViewportSize({ width: 1280, height: 720 });
  await row.getByRole("button", { name: "Undo" }).click();
  await centred(page);
  await page.getByRole("button", { name: "Undo assignment" }).click();
  await expect(page.getByRole("dialog")).toContainText("5 tasks were removed.");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(row).toContainText("Undone");
  expect((await c.from("tasks").select("id").eq("template_id", t!.id)).data).toEqual([]);
});

test("a student's essay-writing request is refused and stores nothing", async ({ page }) => {
  const s = await clientFor(ASHA_EMAIL, PW);
  const before = (await s.from("roadmap_requests").select("id", { count: "exact", head: true })).count;
  await login(page, ASHA_EMAIL, /student/);
  await page.goto("/student/roadmap");
  await page.getByRole("button", { name: "Ask for a personalised roadmap" }).click();
  const d = page.getByRole("dialog"); await centred(page);
  await d.getByLabel("Your goal").fill("Write my UCAS personal statement for me");
  await d.getByRole("button", { name: "Send to my counsellor" }).click();
  await expect(d.getByRole("alert")).toContainText("can't write essays, personal statements or papers");
  expect((await s.from("roadmap_requests").select("id", { count: "exact", head: true })).count).toBe(before);
});

test("a student's request reaches nothing until the counsellor reviews, edits and approves it", async ({ page }) => {
  const s = await clientFor(ASHA_EMAIL, PW);
  await login(page, ASHA_EMAIL, /student/);
  await page.goto("/student/roadmap");
  await page.getByRole("button", { name: "Ask for a personalised roadmap" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Your goal").fill("A summer plan for economics");
  await d.getByRole("button", { name: "Send to my counsellor" }).click();
  await expect(page.getByTestId("roadmap-request")).toContainText("Waiting for your counsellor");
  await page.screenshot({ path: `${SHOTS}/student-waiting-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${SHOTS}/student-waiting-390.png`, fullPage: true }); await page.setViewportSize({ width: 1280, height: 720 });
  expect((await s.from("tasks").select("id")).data).toEqual([]);
  expect((await s.from("roadmap_drafts").select("id")).data).toEqual([]);

  await login(page, COUNSELLOR, /counsellor\/dashboard/);
  const queue = page.getByRole("region", { name: "Awaiting your review" });
  await queue.getByRole("link", { name: /Asha Asks, asked for a roadmap/ }).click();
  await page.waitForURL(new RegExp(`/students/${ASHA}/roadmap`));
  const panel = page.getByTestId("roadmap-draft");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Asha asked:");
  await expect(panel).toContainText("A summer plan for economics");
  expect((await s.from("tasks").select("id")).data).toEqual([]); // a draft exists, the roadmap is untouched
  await page.screenshot({ path: `${SHOTS}/counsellor-request-draft-1440.png`, fullPage: true });

  const boxes = panel.getByRole("checkbox");
  const total = await boxes.count(); expect(total).toBeGreaterThan(0);
  if (total > 1) await boxes.last().uncheck();
  const keep = total > 1 ? total - 1 : total;
  const firstTask = panel.getByLabel("Task", { exact: true }).first();
  await firstTask.fill(`${MARK} edited by the counsellor`);
  await panel.getByRole("button", { name: `Review and approve ${keep}` }).click();
  await centred(page);
  await page.getByRole("button", { name: "Approve and add" }).click();
  await expect(panel).toBeHidden();

  const { data: got } = await s.from("tasks").select("title, status").like("plan_key", "draft:%");
  expect(got).toHaveLength(keep);
  expect(got!.every((t) => t.status === "not_started")).toBe(true);
  expect(got!.map((t) => t.title)).toContain(`${MARK} edited by the counsellor`);
  expect((await s.from("roadmap_requests").select("status, task_count").order("created_at", { ascending: false }).limit(1).single()).data).toEqual({ status: "approved", task_count: keep });
  const { data: events } = await s.from("student_events").select("type").in("type", ["roadmap_requested", "roadmap_request_approved"]).order("id", { ascending: false }).limit(2);
  expect(new Set(events!.map((e) => e.type))).toEqual(new Set(["roadmap_requested", "roadmap_request_approved"]));

  await login(page, ASHA_EMAIL, /student/);
  await page.goto("/student/roadmap");
  await expect(page.getByText(`${MARK} edited by the counsellor`).first()).toBeVisible();
  await expect(page.getByTestId("roadmap-request")).toContainText(`Your counsellor added ${keep}`);
});
