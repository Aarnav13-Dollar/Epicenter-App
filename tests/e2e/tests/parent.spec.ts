import { test, expect, type Page } from "@playwright/test";
import { clientFor, CREDS } from "../support/db";

test.describe.configure({ mode: "serial" });
const PW = "Test-Passw0rd!"; const S13 = "13000000-0000-0000-0000-000000000001"; const PARENT = "s13-parent@epicenter-test.dev";
async function login(page: Page, email: string, home: string) {
  await page.context().clearCookies(); await page.goto("/login");
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click('button[type="submit"]'); await page.waitForURL(`**${home}`);
}
test("invite, consent, dashboard, privacy limits and the student's exact preview", async ({ page }) => {
  test.setTimeout(240_000);
  const c = await clientFor(CREDS.counsellor.email, PW); const s = await clientFor("s13-student@epicenter-test.dev", PW); const p = await clientFor(PARENT, PW);
  await c.from("parent_links").delete().eq("student_id", S13);
  await c.from("parent_invites").update({ revoked_at: new Date().toISOString() }).eq("student_id", S13).is("used_at", null);
  await p.rpc("withdraw_parent_consent", { student: S13 });
  await c.from("compass_releases").update({ family_released: false }).eq("student_id", S13);
  await s.from("documents").delete().eq("owner_id", S13);
  await s.from("documents").insert({ owner_id: S13, storage_path: `${S13}/personal-statement-draft.pdf` });
  const notes: string[] = [];
  for (const v of ["private", "shared"]) notes.push((await c.from("notes").insert({ student_id: S13, visibility: v, type: "meeting", final_text: `E2EPARENT ${v} text`, raw_text: "x" }).select("id").single()).data!.id);
  try {
    await login(page, CREDS.counsellor.email, "/counsellor/dashboard");
    // The third visibility level, through the real composer.
    await page.goto(`/counsellor/students/${S13}/notes`);
    await page.getByLabel("New meeting note").fill("E2EPARENT family text");
    await page.getByRole("radio", { name: "Family" }).click();
    await page.getByRole("button", { name: "Save note" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "E2EPARENT family text" }).getByText("Family", { exact: true })).toBeVisible({ timeout: 20_000 });
    await page.goto(`/counsellor/students/${S13}/family`);
    await page.getByLabel("Parent’s email").fill(PARENT);
    await page.getByRole("button", { name: "Create invite" }).click();
    const link = await page.getByLabel("Invite link").inputValue();

    await login(page, PARENT, "/parent");
    await expect(page.getByRole("heading", { name: "No child linked yet" })).toBeVisible();
    await page.goto(new URL(link).pathname);
    await page.getByRole("button", { name: "Link this child to my account" }).click();
    await page.waitForURL("**/parent");
    await expect(page.getByRole("heading", { name: /Before you see Compass/ })).toBeVisible();
    await expect(page.getByTestId("family-dashboard")).toHaveCount(0);
    expect(await page.content()).not.toContain("E2EPARENT");
    const agree = page.getByRole("button", { name: "I agree" });
    await expect(agree).toBeDisabled();
    await page.getByRole("checkbox").check(); await agree.click();
    const dash = page.getByTestId("family-dashboard");
    await expect(dash).toBeVisible({ timeout: 20_000 });
    await expect(dash.getByText("E2EPARENT family text")).toBeVisible();
    for (const no of ["E2EPARENT private", "E2EPARENT shared", "personal-statement-draft"]) expect(await page.content()).not.toContain(no);
    // No way into anyone else, or into the app.
    await page.goto("/parent?child=22222222-2222-2222-2222-222222222222");
    await expect(page.getByTestId("family-dashboard").getByRole("heading", { level: 1 })).toContainText("Compass");
    for (const path of ["/student/home", "/counsellor/students", "/admin/opportunities", `/counsellor/students/${S13}/plan`]) { await page.goto(path); await expect(page).toHaveURL(/\/parent$/); }
    await page.goto("/parent");
    // Streamed content is in the page before it is shown: wait until it is visible.
    await expect(page.getByTestId("family-dashboard").getByRole("heading", { level: 1 })).toBeVisible();
    // Four pages, and every one of them opens.
    const nav = page.getByRole("navigation", { name: "Family" });
    await expect(nav.getByRole("link")).toHaveText(["Dashboard", "Profile", "Compass", "Counsellor notes"]); expect(await page.locator("aside a").count()).toBe(4);
    for (const [l, id] of [["Profile", "family-profile"], ["Compass", "family-compass"], ["Counsellor notes", "family-notes"], ["Dashboard", "family-dashboard"]] as const) { await nav.getByRole("link", { name: l, exact: true }).click(); await expect(page.getByTestId(id)).toBeVisible({ timeout: 15_000 }); }
    await expect(page.getByText("Not shared yet")).toBeVisible();
    for (const path of ["/parent/universities", "/parent/plan", "/parent/applications"]) { const r = await page.goto(path); expect(r!.status()).toBe(404); }
    await page.goto("/parent"); await expect(page.getByTestId("family-dashboard").getByRole("heading", { level: 1 })).toBeVisible();
    const parentSees = await page.getByTestId("family-dashboard").innerText();

    await login(page, "s13-student@epicenter-test.dev", "/student/home");
    await page.goto("/student/family");
    await expect(page.getByText("1 parent is linked to you.")).toBeVisible();
    await expect(page.getByTestId("family-dashboard").getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.getByTestId("family-dashboard").innerText()).toBe(parentSees);
    await page.getByRole("checkbox", { name: /personal-statement-draft/ }).click();
    await expect(page.getByText("Family can see this")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("family-dashboard").getByText("personal-statement-draft.pdf")).toBeVisible({ timeout: 20_000 });
    expect(JSON.stringify((await p.rpc("family_view", { target: S13 })).data)).toContain("personal-statement-draft");
    await page.getByRole("checkbox", { name: /personal-statement-draft/ }).click();
    await expect(page.getByText("Only you and your counsellor")).toBeVisible({ timeout: 20_000 });
    expect(JSON.stringify((await p.rpc("family_view", { target: S13 })).data)).not.toContain("personal-statement-draft");

    // The counsellor releases the Compass to the family, and only then does it appear.
    await login(page, CREDS.counsellor.email, "/counsellor/dashboard"); await page.goto(`/counsellor/students/${S13}/family`);
    const release = page.getByRole("checkbox", { name: "Release the Compass to parents" }); if (await release.isEnabled()) { await release.click(); await expect(release).toBeChecked({ timeout: 15_000 });
      await login(page, PARENT, "/parent"); await page.goto("/parent/compass"); await expect(page.getByTestId("family-compass").getByRole("heading", { name: /^Who Compass is/ })).toBeVisible(); const t = await page.getByTestId("family-compass").innerText(); expect(t).not.toMatch(/\byou(r)?\b/i); await c.from("compass_releases").update({ family_released: false }).eq("student_id", S13); }
    await login(page, PARENT, "/parent");
    await page.getByRole("button", { name: "Withdraw my agreement" }).click();
    await page.getByRole("button", { name: "Withdraw", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Before you see/ })).toBeVisible({ timeout: 20_000 });
  } finally {
    await c.from("notes").delete().in("id", notes); await c.from("notes").delete().eq("student_id", S13).like("final_text", "E2EPARENT%");
    await c.from("parent_links").delete().eq("student_id", S13); await s.from("documents").delete().eq("owner_id", S13);
  }
});
test("an invalid invite says so and names no child", async ({ page }) => {
  await page.goto("/invite/not-a-real-token");
  await expect(page.getByRole("heading", { name: "This invite isn't valid" })).toBeVisible();
});
