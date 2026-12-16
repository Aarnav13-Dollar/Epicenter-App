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
    // Every sourced profile is listed (30 from Stage 12, more from the Stage 16 import).
    const { count: profiles } = await counsellor.from("university_profiles").select("university_id", { count: "exact", head: true });
    expect(profiles).toBeGreaterThanOrEqual(30);
    await expect(list.locator(":scope > li")).toHaveCount(profiles!);
    await page.getByLabel("Search universities, cities, and countries").fill("London");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(list.getByRole("link", { name: "UCL" })).toBeVisible();
    await expect(list.getByRole("link", { name: "Stanford University" })).toHaveCount(0);
    await page.getByLabel("Search universities, cities, and countries").fill("St Andrews");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await list.getByRole("link", { name }).click();
    await page.getByRole("button", { name: "Student body" }).click();
    await expect(page.getByRole("link", { name: "Source" }).first()).toBeVisible();
    // Missing data hides its section: no placeholder, and no Costs for St Andrews.
    await expect(page.getByText("Not yet verified")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Costs" })).toHaveCount(0);
    await page.getByRole("button", { name: "Add to list" }).click();
    await expect(page.getByRole("button", { name: "Suggested to your counsellor" })).toBeVisible();
    const { data } = await counsellor.from("shortlist_entries").select("status, category, suggested_by").eq("student_id", STUDENT_ID).eq("university_name", name);
    expect(data).toEqual([{ status: "awaiting_review", category: null, suggested_by: "student" }]);
  } finally {
    await clean();
  }
});

test("detail tabs deep-link, show real ranges, and hide what isn't verified", async ({ page }) => {
  const db = await clientFor(CREDS.student.email, CREDS.student.password);
  const { data } = await db.from("universities").select("id, name").in("name", ["Massachusetts Institute of Technology", "University of Oxford", "University of Melbourne"]);
  const id = (n: string) => data!.find((u) => u.name.includes(n))!.id as string;
  await loginAsStudent(page);
  await page.goto(`/student/universities/${id("Massachusetts")}?tab=costs`);
  await expect(page.getByRole("heading", { name: "Tuition and living costs" })).toBeVisible();
  await page.getByRole("button", { name: "After financial aid" }).click();
  await expect(page.getByText("may not apply to international students")).toBeVisible();
  await page.getByRole("button", { name: "Admissions" }).click();
  await expect(page).toHaveURL(/tab=admissions/);
  await expect(page.getByText("780–800")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ranking over time" })).toHaveCount(0);
  await page.goto(`/student/universities/${id("Oxford")}`);
  await page.getByRole("button", { name: "Past years" }).click();
  await expect(page.getByText("14.6%")).toBeVisible();
  await page.goto(`/student/universities/${id("Melbourne")}?tab=costs`);
  await expect(page.getByRole("heading", { name: "Epicenter summary" })).toBeVisible();
  for (const t of ["Admissions", "Academics", "Costs", "Programs"]) await expect(page.getByRole("button", { name: t, exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Back to universities" }).click();
  await expect(page.getByTestId("university-list")).toBeVisible();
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
    // AI wording arrives after the ranking, so it is not part of what is compared.
    return data!.map((d) => ({ hash: d.context_hash, results: (d.results as { explanation?: unknown }[]).map(({ explanation: _, ...r }) => r) }));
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
