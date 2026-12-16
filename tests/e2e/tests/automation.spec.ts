import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 16 Agent F (item 12): the monthly family report's approve-and-send flow,
// notification settings and the public unsubscribe link. Fixtures:
// packages/db/tests/seed_stage16f_fixtures.sql. Each run uses a fresh far-future
// month so its draft is unique.
test.describe.configure({ mode: "serial" });
const PW = "Test-Passw0rd!";
const STUDENT = "16f00000-0000-0000-0000-000000000002";
const COUNSELLOR = "16f00000-0000-0000-0000-000000000001";
const MILESTONE = "16f00000-0000-0000-0000-0000000000a1";
const email = (n: string) => `s16f-${n}@epicenter-test.dev`;
const shots = "/private/tmp/claude-501/s16-f";

const year = 2300 + Math.floor(Math.random() * 500); const mon = Math.floor(Math.random() * 12);
const MONTH = `${year}-${String(mon + 1).padStart(2, "0")}-01`;
const LABEL = new Date(`${MONTH}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const TAG = `E2E${year}${mon}`;
const EDITED = `${TAG} A steady month, reviewed by the counsellor.`;
const at = `${MONTH.slice(0, 8)}12T06:00:00Z`;

async function login(page: Page, who: string, home: string) {
  await page.context().clearCookies(); await page.goto("/login");
  await page.fill("#email", email(who)); await page.fill("#password", PW);
  await page.click('button[type="submit"]'); await page.waitForURL(`**${home}`, { timeout: 30_000 });
}

const made: { notes: string[]; tasks: string[]; report: string } = { notes: [], tasks: [], report: "" };
test.beforeAll(async () => {
  const c = await clientFor(email("counsellor"), PW);
  const { data: n } = await c.from("notes").insert([
    { student_id: STUDENT, author_id: COUNSELLOR, visibility: "family", type: "meeting", raw_text: "x", final_text: `${TAG} FAMILYVISIBLE on track`, created_at: at },
    { student_id: STUDENT, author_id: COUNSELLOR, visibility: "private", type: "meeting", raw_text: "x", final_text: `${TAG} PRIVATEHIDDEN worry`, created_at: at },
  ]).select("id");
  made.notes = (n ?? []).map((r) => r.id as string);
  const { data, error } = await c.rpc("generate_monthly_report", { p_student: STUDENT, p_month: MONTH, p_as_of: null, p_overwrite: true });
  if (error) throw new Error(error.message);
  made.report = data as string;
});
test.afterAll(async () => {
  const c = await clientFor(email("counsellor"), PW);
  if (made.notes.length) await c.from("notes").delete().in("id", made.notes);
  if (made.tasks.length) await c.from("tasks").delete().in("id", made.tasks);
  const s = await clientFor(email("student"), PW);
  await s.from("notification_settings").upsert({ user_id: STUDENT, in_app_reminders: true, email_reminders: true, email_digest: true, email_reports: true });
});

test("before approval the parent sees nothing of the draft", async ({ page }) => {
  await login(page, "parent", "/parent");
  await page.goto("/parent/notes");
  await expect(page.getByTestId("family-reports")).toBeVisible({ timeout: 20_000 });
  // The family note itself is on this page (it was released to the family); the draft is not.
  await expect(page.getByTestId("family-reports").getByText(TAG)).toHaveCount(0);
  await expect(page.getByText("PRIVATEHIDDEN")).toHaveCount(0);
});

test("the counsellor reviews the draft (family notes only), edits it and approves; it is sent", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, "counsellor", "/counsellor/dashboard");
  await page.locator("aside nav").getByRole("link", { name: "Reports", exact: true }).click();
  await page.getByRole("link", { name: /Monthly family reports/ }).click();
  await expect(page.getByRole("heading", { name: "Monthly family reports" })).toBeVisible({ timeout: 20_000 });
  const card = page.locator(`[aria-labelledby="report-${made.report}-h"]`);
  await expect(card).toBeVisible();
  await card.getByText("Facts used").click();
  await expect(card.getByText(`${TAG} FAMILYVISIBLE on track`).first()).toBeVisible();
  await expect(page.getByText("PRIVATEHIDDEN")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 }); await page.screenshot({ path: `${shots}/queue-1440.png`, fullPage: true });
  await card.getByLabel("Report text").fill(EDITED);
  await card.getByRole("button", { name: "Approve and send" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: `Send Felix Student’s report for ${LABEL}?` })).toBeVisible();
  // Centred, per CLAUDE.md §4.
  const box = (await dialog.boundingBox())!; const vp = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(4);
  await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/approve-dialog-1440.png` });
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(dialog).toHaveCount(0, { timeout: 20_000 });
  await expect(card).toHaveCount(0, { timeout: 20_000 });
  const c = await clientFor(email("counsellor"), PW);
  await expect.poll(async () => (await c.from("monthly_reports").select("status, body, sent_parent_count").eq("student_id", STUDENT).eq("month", MONTH).single()).data)
    .toEqual({ status: "released", body: EDITED, sent_parent_count: 1 });
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${shots}/queue-390.png`, fullPage: true });
});

test("the consenting parent and the student both receive it", async ({ page }) => {
  await login(page, "parent", "/parent");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" }).getByText(`Felix's monthly report for ${LABEL}`).first()).toBeVisible();
  await page.goto("/parent/notes");
  await expect(page.getByTestId("family-reports").getByText(EDITED)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("PRIVATEHIDDEN")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${shots}/parent-reports-390.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.screenshot({ path: `${shots}/parent-reports-1440.png`, fullPage: true });

  await login(page, "parent-noconsent", "/parent");
  await page.goto("/parent/notes");
  await expect(page.getByText(EDITED)).toHaveCount(0);

  await login(page, "student", "/student/home");
  await page.goto("/student/builder#reports");
  await expect(page.getByText(EDITED)).toBeVisible({ timeout: 20_000 });
});

test("notification settings save from the panel, in a centred dialog", async ({ page }) => {
  await login(page, "student", "/student/home");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await page.getByRole("button", { name: "Notification settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Notification settings" });
  await expect(dialog.getByLabel("Reminder emails")).toBeChecked({ timeout: 15_000 });
  await dialog.getByLabel("Reminder emails").uncheck();
  await dialog.getByRole("button", { name: "Save settings" }).click();
  await expect(dialog.getByText("Saved.")).toBeVisible();
  await page.screenshot({ path: `${shots}/settings-1440.png` });
  const s = await clientFor(email("student"), PW);
  expect((await s.from("notification_settings").select("email_reminders, in_app_reminders").single()).data).toEqual({ email_reminders: false, in_app_reminders: true });
});

test("the unsubscribe link works without logging in", async ({ page }) => {
  const s = await clientFor(email("student"), PW);
  await s.from("notification_settings").upsert({ user_id: STUDENT, email_reports: true });
  const { data } = await s.from("email_outbox").select("unsubscribe_token").eq("category", "report").not("unsubscribe_token", "is", null).limit(1).single();
  await page.context().clearCookies();
  await page.goto(`/unsubscribe?t=bad-token`);
  await page.getByRole("button", { name: "Stop these emails" }).click();
  await expect(page.getByText("This link isn't valid")).toBeVisible();
  await page.goto(`/unsubscribe?t=${data!.unsubscribe_token}`);
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${shots}/unsubscribe-390.png` });
  await page.getByRole("button", { name: "Stop these emails" }).click();
  await expect(page.getByText("You won’t get monthly report emails any more.")).toBeVisible();
  expect((await s.from("notification_settings").select("email_reports").single()).data).toEqual({ email_reports: false });
});
