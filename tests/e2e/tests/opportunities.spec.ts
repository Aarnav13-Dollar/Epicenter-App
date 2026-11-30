import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

const PW = "Test-Passw0rd!";
async function login(page: Page, email: string, home: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click('button[type="submit"]');
  await page.waitForURL(`**${home}`);
}
test("Epicenter admin reviews a candidate; a dead link can't be approved", async ({ page }) => {
  test.setTimeout(120_000);
  const admin = await clientFor("s13-admin@epicenter-test.dev", PW);
  const student = await clientFor("s13-student@epicenter-test.dev", PW);
  const row = { title: "E2E review candidate", organiser: "E2E", type: "competition", subjects: ["economics"], vertical: "academic", effort_hours: 5, registration_url: "https://example.com/", source_url: "https://example.com/does-not-exist-404", status: "pending", scope: "global", discovered: true };
  const { data: have } = await admin.from("opportunities").select("id").eq("title", row.title).maybeSingle();
  const id = have ? (await admin.from("opportunities").update(row).eq("id", have.id).select("id").single()).data!.id : (await admin.from("opportunities").insert(row).select("id").single()).data!.id;
  try {
    await login(page, "s13-admin@epicenter-test.dev", "/admin/opportunities");
    const card = page.getByRole("region", { name: "Review queue" }).getByRole("listitem").filter({ hasText: row.title }).filter({ hasText: "E2E" }).first();
    await card.getByRole("button", { name: `Approve ${row.title}` }).click();
    await expect(card.getByRole("alert")).toContainText("didn't check out");
    expect((await student.from("opportunities").select("id").eq("id", id)).data).toEqual([]);
    await admin.from("opportunities").update({ source_url: "https://example.com/" }).eq("id", id);
    await card.getByRole("button", { name: `Approve ${row.title}` }).click();
    await expect(card.getByRole("status")).toContainText("Approved", { timeout: 20_000 });
    expect((await student.from("opportunities").select("id").eq("id", id)).data).toHaveLength(1);
  } finally { await admin.from("opportunities").update({ status: "rejected" }).eq("id", id); }
});
test("the admin has no way into student areas", async ({ page }) => {
  await login(page, "s13-admin@epicenter-test.dev", "/admin/opportunities");
  for (const p of ["/counsellor/students", "/student/home", "/counsellor/students/13000000-0000-0000-0000-000000000001/compass"]) { await page.goto(p); await expect(page).toHaveURL(/\/admin\/opportunities/); }
});
test("a counsellor adds and approves a school entry, and hides and flags a global one", async ({ page }) => {
  test.setTimeout(150_000);
  const c = await clientFor("rls-counsellor1@epicenter-test.dev", PW); const student = await clientFor("s13-student@epicenter-test.dev", PW);
  const title = `E2E school lecture ${Date.now()}`;
  await login(page, "rls-counsellor1@epicenter-test.dev", "/counsellor/dashboard");
  await page.goto("/counsellor/opportunities");
  await page.getByRole("button", { name: "Add for our school" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Title").fill(title); await d.getByLabel("Organiser").fill("Indus");
  await d.getByLabel("Official page").fill("https://example.com/"); await d.getByLabel("Registration link").fill("https://example.com/");
  await d.getByLabel("Economics").check();
  await d.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: `Approve ${title}` }).click();
  await expect(page.getByRole("button", { name: `Reject ${title}` })).toHaveCount(0, { timeout: 20_000 });
  const { data } = await student.from("opportunities").select("id").eq("title", title);
  expect(data).toHaveLength(1);
  await c.from("opportunities").update({ status: "rejected" }).eq("title", title);

  const name = "Doing Economics";
  const { data: o } = await c.from("opportunities").select("id").eq("title", name).single();
  await page.getByLabel("Search opportunities").fill(name);
  await page.getByRole("button", { name: `Hide from our students ${name}` }).click();
  await expect(page.getByRole("button", { name: `Show to our students ${name}` })).toBeVisible({ timeout: 20_000 });
  expect((await student.from("opportunities").select("id").eq("id", o!.id)).data).toEqual([]);
  await page.getByRole("button", { name: `Show to our students ${name}` }).click();
  await expect(page.getByRole("button", { name: `Hide from our students ${name}` })).toBeVisible({ timeout: 20_000 });
  const flag = page.getByRole("button", { name: `Flag ${name}` });
  if (await flag.isVisible()) { await flag.click(); await page.getByRole("button", { name: "Send flag" }).click(); await expect(page.getByText("Flagged for review")).toBeVisible({ timeout: 20_000 }); }
  const admin = await clientFor("s13-admin@epicenter-test.dev", PW);
  expect((await admin.from("opportunity_flags").select("id").eq("opportunity_id", o!.id).is("resolved_at", null)).data!.length).toBeGreaterThan(0);
  await admin.from("opportunity_flags").update({ resolved_at: new Date().toISOString() }).eq("opportunity_id", o!.id);
});
