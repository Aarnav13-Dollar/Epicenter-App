import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";
import { loginAsCounsellor } from "../support/auth";

const S13 = { id: "13000000-0000-0000-0000-000000000001", email: "s13-student@epicenter-test.dev", password: "Test-Passw0rd!" };
async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", "Test-Passw0rd!");
  await page.click('button[type="submit"]');
}
const LIKES = ["Develop a new medicine", "Conduct chemical experiments", "Study the movement of planets", "Examine blood samples using a microscope", "Investigate the cause of a fire", "Work in a biology lab", "Invent a replacement for sugar", "Build kitchen cabinets", "Assemble electronic parts", "Repair household appliances", "Test the quality of parts before shipment", "Repair and install locks"];

test("a student takes Interests, resumes part-way, and sees nothing until the counsellor releases it", async ({ page }) => {
  test.setTimeout(180_000);
  const c = await clientFor("rls-counsellor1@epicenter-test.dev", S13.password);
  await c.from("compass_releases").delete().eq("student_id", S13.id);

  await login(page, S13.email);
  await page.waitForURL("**/student/home");
  await page.goto("/student/assessments/interests");
  const start = page.getByRole("button", { name: "Start", exact: true });
  const progress = page.getByRole("progressbar", { name: "Progress" });
  // Either a fresh start or a resumed attempt: wait for whichever renders.
  await expect(start.or(progress)).toBeVisible();
  if (await start.isVisible()) await start.click();
  await expect(page.getByRole("progressbar", { name: "Progress" })).toBeVisible();
  for (const l of LIKES.slice(7)) await page.getByLabel(l, { exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 6")).toBeVisible();

  // Save and resume: leave, come back, land on the first unanswered page.
  await page.goto("/student/assessments");
  await page.getByRole("link", { name: "Continue Interests" }).click();
  await expect(page.getByText("Page 2 of 6")).toBeVisible();
  for (const l of LIKES.slice(0, 7)) await page.getByLabel(l, { exact: true }).check();
  for (let p = 3; p <= 6; p++) { await page.getByRole("button", { name: "Next", exact: true }).click(); await expect(page.getByText(`Page ${p} of 6`)).toBeVisible(); }
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "Finished. Nice work." })).toBeVisible();
  await page.goto("/student/assessments");
  await expect(page.getByText("Your results are with your counsellor.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Your Compass" })).toHaveCount(0);

  await page.context().clearCookies();
  await loginAsCounsellor(page);
  await page.goto(`/counsellor/students/${S13.id}/compass`);
  await page.getByRole("button", { name: /Build the Compass|Rebuild/ }).click();
  const working = page.getByRole("button", { name: "Reading the results…" });
  await expect(working).toBeVisible();
  await expect(working).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByText("Not shared yet")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gaps and bridges" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "For your next meeting" })).toBeVisible();
  await page.getByRole("button", { name: "Review and release" }).click();
  await page.getByRole("dialog").getByLabel("Line 1").fill("You were drawn to investigating how things work.");
  await page.getByRole("button", { name: "Release to student" }).click();
  await expect(page.getByText(/^Released/)).toBeVisible();

  await login(page, S13.email);
  await page.waitForURL("**/student/home");
  await page.goto("/student/assessments");
  const mine = page.getByRole("region", { name: "Your Compass" });
  await expect(mine.getByText("You were drawn to investigating how things work.")).toBeVisible();
  await expect(mine.getByText("Worth exploring", { exact: true })).toBeVisible();
  await expect(mine.getByText("For your next meeting")).toHaveCount(0);
  await expect(mine.getByText(/you should/i)).toHaveCount(0);
});

test("attribution for every instrument is on the page", async ({ page }) => {
  await login(page, S13.email);
  await page.waitForURL("**/student/home");
  await page.goto("/student/assessments");
  const footer = page.locator("main footer");
  for (const t of [/O\*NET Tools Developer License/, /Items from the International Personality Item Pool/, /Statements from the International Personality Item Pool/, /Original items written by Epicenter/]) await expect(footer.getByText(t)).toBeVisible();
});
