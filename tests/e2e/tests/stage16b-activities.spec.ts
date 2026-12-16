import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 16 B: activities on My Profile, and confirmed roadmap work reaching the
// profile only through the counsellor's confirm. Own fixtures only
// (packages/db/tests/seed_stage16b_fixtures.sql).
const PASSWORD = "Test-Passw0rd!";
const STUDENT = { id: "16b00000-0000-0000-0000-000000000003", email: "s16b-e2e@epicenter-test.dev" };
const COUNSELLOR = { email: "s16b-counsellor@epicenter-test.dev" };
const TAG = "S16B-E2E";
const SHOTS = "/private/tmp/claude-501/s16-b";

async function login(page: Page, email: string, home: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`**${home}**`);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const c = await clientFor(COUNSELLOR.email, PASSWORD);
  await c.from("tasks").delete().eq("student_id", STUDENT.id).like("title", `${TAG}%`);
  await c.from("student_activities").delete().eq("student_id", STUDENT.id).like("title", `${TAG}%`);
});

test("a student adds an activity on My Profile and it is recorded as an event", async ({ page }) => {
  const s = await clientFor(STUDENT.email, PASSWORD);
  const before = (await s.from("student_events").select("id", { count: "exact", head: true }).eq("student_id", STUDENT.id).eq("type", "activity_added")).count ?? 0;

  await login(page, STUDENT.email, "/student/home");
  await page.goto("/student/profile");
  const card = page.locator("#activities");
  await card.getByRole("button", { name: "Add an activity" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Type").selectOption("research");
  await dialog.getByLabel("Name").fill(`${TAG} Paper on development economics`);
  await dialog.getByLabel("Role (optional)").fill("Author");
  await dialog.getByLabel("Hours per week").fill("3");
  await dialog.getByLabel("What you did (optional)").fill("An independent paper on microfinance in Karnataka.");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const row = card.getByTestId("activity-row").filter({ hasText: `${TAG} Paper on development economics` });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Research");
  await expect(row).toContainText("3 hrs/week");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await card.screenshot({ path: `${SHOTS}/activities-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await card.screenshot({ path: `${SHOTS}/activities-390.png` });

  await expect.poll(async () => (await s.from("student_events").select("id", { count: "exact", head: true }).eq("student_id", STUDENT.id).eq("type", "activity_added")).count ?? 0).toBe(before + 1);
});

test("confirmed work reaches the profile once, only after the confirm, and leaves on reopen", async ({ page }) => {
  const c = await clientFor(COUNSELLOR.email, PASSWORD);
  const s = await clientFor(STUDENT.email, PASSWORD);
  const title = `${TAG} Write a paper on Economics ${Date.now()}`;
  const { data: task } = await c.from("tasks").insert({ student_id: STUDENT.id, title, category: "academic", assignee: "student", status: "not_started" }).select("id").single();
  const taskId = task!.id as string;
  await s.from("tasks").update({ status: "pending_review", pending_review_at: new Date().toISOString() }).eq("id", taskId);
  const entries = async () => (await c.from("student_activities").select("id, kind").eq("source_task_id", taskId)).data ?? [];
  expect(await entries()).toHaveLength(0); // ticked is not enough

  await login(page, COUNSELLOR.email, "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${STUDENT.id}/roadmap`);
  const row = page.locator("li", { hasText: title });
  await row.getByRole("button", { name: "Confirm" }).click();
  await expect(row.getByText("Complete", { exact: true })).toBeVisible();
  await expect.poll(entries).toHaveLength(1);
  expect((await entries())[0]!.kind).toBe("research");

  // A second confirm click (or a retry) never makes a second entry.
  await page.reload();
  await expect.poll(entries).toHaveLength(1);

  await login(page, STUDENT.email, "/student/home");
  await page.goto("/student/profile");
  const entry = page.locator("#activities").getByTestId("activity-row").filter({ hasText: title });
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText("From confirmed roadmap work");
  await expect(entry.getByRole("button", { name: `Edit ${title}` })).toHaveCount(0); // the counsellor's to edit
  await entry.getByRole("button", { name: `Hide ${title}` }).click();
  await expect(entry).toContainText("Hidden from your profile");

  await login(page, COUNSELLOR.email, "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${STUDENT.id}/roadmap`);
  await page.locator("li", { hasText: title }).getByRole("button", { name: "Reopen" }).click();
  await expect.poll(entries).toHaveLength(0);
  await expect.poll(async () => {
    const rows = (await s.from("student_events").select("payload").eq("student_id", STUDENT.id).eq("type", "task_unconfirmed").order("id", { ascending: false }).limit(1)).data ?? [];
    return (rows[0]?.payload as { task_id?: string } | undefined)?.task_id;
  }).toBe(taskId);
});
