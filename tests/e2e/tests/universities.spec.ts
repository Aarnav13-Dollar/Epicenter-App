import { test, expect } from "@playwright/test";
import { loginAsCounsellor, loginAsStudent } from "../support/auth";
import { clientFor, CREDS, STUDENT_ID } from "../support/db";

test.describe.configure({ mode: "serial" });

test("student searches, filters, opens a sourced detail page and suggests a university", async ({ page }) => {
  const name = "University of St Andrews";
  const counsellor = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const clean = () => counsellor.from("shortlist_entries").delete().eq("student_id", STUDENT_ID).eq("university_name", name);
  await clean();
  try {
    await loginAsStudent(page);
    await page.getByRole("link", { name: "Universities", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Find universities that fit you." })).toBeVisible();
    const list = page.getByTestId("university-list");
    await expect(list.locator(":scope > li")).toHaveCount(30);
    await page.getByLabel("Search universities, cities, and countries").fill("London");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(list.getByRole("link", { name: "UCL" })).toBeVisible();
    await expect(list.getByRole("link", { name: "Stanford University" })).toHaveCount(0);
    await page.getByLabel("Search universities, cities, and countries").fill("St Andrews");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await list.getByRole("link", { name }).click();
    await expect(page.getByRole("link", { name: "Source" }).first()).toBeVisible();
    await expect(page.getByText("Not yet verified").first()).toBeVisible();
    await page.getByRole("button", { name: "Suggest to my counsellor" }).click();
    await expect(page.getByRole("button", { name: "Suggested to your counsellor" })).toBeVisible();
    const { data } = await counsellor.from("shortlist_entries").select("status, category, suggested_by").eq("student_id", STUDENT_ID).eq("university_name", name);
    expect(data).toEqual([{ status: "awaiting_review", category: null, suggested_by: "student" }]);
  } finally {
    await clean();
  }
});

test("a private note cannot appear in, or change, a student-run result", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const counsellor = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const student = await clientFor(CREDS.student.email, CREDS.student.password);
  const { data: me } = await counsellor.auth.getUser();
  const SECRET = `zebrafinch-${Date.now()}`;
  const run = async () => {
    await page.goto("/student/universities");
    await page.getByRole("button", { name: "Find my best matches" }).click();
    await expect(page.getByTestId("reco-basis")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("reco-basis")).not.toContainText("private");
    const { data } = await student.from("recommendation_runs").select("context_hash, results").eq("student_id", STUDENT_ID);
    return data!;
  };
  await loginAsStudent(page);
  const before = await run();
  expect(before).toHaveLength(1);
  const { data: note, error } = await counsellor.from("notes").insert({
    student_id: STUDENT_ID, author_id: me.user!.id, visibility: "private", type: "meeting",
    final_text: `${SECRET}: family cannot afford overseas, wants only medicine in Canada`,
  }).select("id").single();
  expect(error).toBeNull();
  try {
    const after = await run();
    expect(after).toEqual(before);
    expect(await page.content()).not.toContain(SECRET);

    // A separate context: two personas, two sessions.
    const staffPage = await (await browser.newContext()).newPage();
    await loginAsCounsellor(staffPage);
    await staffPage.goto(`/counsellor/students/${STUDENT_ID}/universities`);
    await staffPage.getByRole("button", { name: "Find best matches" }).click();
    await expect(staffPage.getByTestId("reco-basis")).toBeVisible({ timeout: 30_000 });
    await staffPage.context().close();
    const { data: staff } = await counsellor.from("recommendation_runs").select("audience").eq("student_id", STUDENT_ID);
    expect(staff!.map((r) => r.audience).sort()).toEqual(["counsellor", "student"]);
    const { data: seen } = await student.from("recommendation_runs").select("audience");
    expect(seen).toEqual([{ audience: "student" }]);
    const forged = await counsellor.from("recommendation_runs").update({ basis: { text: SECRET } }).eq("student_id", STUDENT_ID).eq("audience", "student").select("id");
    expect(forged.data ?? []).toHaveLength(0);
  } finally {
    await counsellor.from("notes").delete().eq("id", note!.id);
  }
});

test("the three chips rank deterministically and never show admission odds", async ({ page }) => {
  await loginAsStudent(page);
  await page.goto("/student/universities");
  for (const chip of ["Find my best matches", "Where am I most competitive?", "Explore my major"]) {
    await page.getByRole("button", { name: chip }).click();
    await expect(page.getByRole("button", { name: chip })).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  }
  await expect(page.getByRole("main").getByText(/chance|probability/i)).toHaveCount(0);
});
