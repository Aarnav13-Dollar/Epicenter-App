import { test, expect } from "@playwright/test";
import { loginAsHead, loginAsCounsellor } from "../support/auth";
import { clientFor, CREDS } from "../support/db";

// Stage 16, item 7. The rollover touches every student, so the UI path is
// exercised as a dry run (preview, then Cancel: nothing written). The committed
// move runs the same database function on the two Stage 16 test students only
// (p_only), and the Journey shows the result in the app. Then it is discarded.
const G11 = "16000000-0000-0000-0000-000000000011";
const G12 = "16000000-0000-0000-0000-000000000012";
const TEST_YEAR = "2097-98";

test.describe.configure({ mode: "serial" });

test("head previews the new year, sees every move, and cancels without changing anything", async ({ page }) => {
  const head = await clientFor(CREDS.head.email, CREDS.head.password);
  const before = (await head.from("academic_years").select("label, is_current")).data!;
  const current = before.find((y) => y.is_current)!.label;

  await loginAsHead(page);
  await page.goto("/counsellor/team");
  await page.getByRole("link", { name: "Academic year" }).click();
  await expect(page.getByRole("heading", { name: "Academic year", level: 1 })).toBeVisible();
  await expect(page.getByText(`The current year is ${current}.`)).toBeVisible();
  await page.getByRole("button", { name: "Preview changes" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("This is a preview. Nothing has changed yet.")).toBeVisible();
  await expect(dialog.getByTestId("rollover-preview")).toContainText("from Grade 11 to Grade 12");
  await expect(dialog.getByTestId("rollover-preview")).toContainText("Graduates Archive");
  // Centred, per the confirmed UI rule.
  const box = (await dialog.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(4);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  const after = (await head.from("academic_years").select("label, is_current")).data!;
  expect(after).toEqual(before);
});

test("a counsellor can't open the academic year page", async ({ page }) => {
  await loginAsCounsellor(page);
  await page.goto("/counsellor/team/academic-year");
  await page.waitForURL("**/counsellor/dashboard");
});

test("a committed move on test students shows on their Journey, and is put back", async ({ page }) => {
  const head = await clientFor(CREDS.head.email, CREDS.head.password);
  await head.rpc("academic_year_discard", { p_label: TEST_YEAR });
  try {
    const { error } = await head.rpc("academic_year_rollover", { p_label: TEST_YEAR, p_start: "2097-08-01", p_end: "2098-06-30", p_commit: true, p_only: [G11, G12] });
    expect(error).toBeNull();

    const current = (await head.from("academic_years").select("label").eq("is_current", true).single()).data!.label;
    await loginAsHead(page);
    await page.goto(`/counsellor/students/${G11}`);
    const journey = page.getByTestId("journey");
    await expect(journey).toBeVisible();
    await expect(journey.getByRole("heading", { name: /Grade 12/ })).toContainText(TEST_YEAR);
    await expect(journey.getByRole("heading", { name: /Grade 11/ })).toContainText(current);

    await page.goto("/counsellor/graduates");
    await expect(page.getByText("Rollover Twelve")).toBeVisible();
  } finally {
    await head.rpc("academic_year_discard", { p_label: TEST_YEAR });
  }
  expect((await head.from("student_profiles").select("grade").eq("user_id", G11).single()).data!.grade).toBe(11);
});
