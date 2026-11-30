import { test, expect } from "@playwright/test";
import { loginAsCounsellor, loginAsStudent } from "../support/auth";
import { clientFor, CREDS, STUDENT_ID } from "../support/db";

test("directory, buddy request, counsellor approval, and the safeguarding boundary", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const student = await clientFor(CREDS.student.email, CREDS.student.password);
  const counsellor = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const reason = `Buddy ${Date.now()}`;
  const { data: alum } = await student.from("alumni_profiles").select("id").eq("full_name", "Aarnav Agrawal").single();
  // Nobody has a delete policy on buddy_requests, so a rerun declines the old one.
  await counsellor.from("buddy_requests").update({ status: "declined" }).eq("student_id", STUDENT_ID).eq("alumni_id", alum!.id);

  await loginAsStudent(page);
  await page.getByRole("link", { name: "Alumni Network" }).click();
  const list = page.getByTestId("alumni-list");
  await expect(list.locator(":scope > li")).toHaveCount(31);
  await expect(list.getByRole("link", { name: /LinkedIn/ })).toHaveCount(1);
  await page.getByLabel("Search alumni").fill("Aarnav");
  await expect(list.locator(":scope > li")).toHaveCount(1);
  await expect(list.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute("href", "https://www.linkedin.com/in/aarnav-agrawal-1b5116270/");
  // The whole card opens the profile.
  await list.getByRole("link", { name: "Aarnav Agrawal", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Aarnav Agrawal" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^LinkedIn/ })).toHaveAttribute("href", "https://www.linkedin.com/in/aarnav-agrawal-1b5116270/");
  await expect(page.getByTestId("more-alumni").locator(":scope > li")).toHaveCount(3);
  await page.getByRole("button", { name: "Request mentoring" }).click();
  await page.getByRole("dialog").getByRole("combobox").selectOption("Personal statement");
  await page.getByRole("dialog").getByRole("textbox").fill(reason);
  await page.getByRole("button", { name: "Send to counsellor" }).click();
  await expect(page.getByRole("button", { name: "Requested" })).toBeDisabled();

  const { data: req } = await student.from("buddy_requests").select("id, status").like("reason", `%${reason}`).single();
  expect(req!.status).toBe("pending");
  const self = await student.from("buddy_requests").update({ status: "approved" }).eq("id", req!.id).select("id");
  expect(self.data ?? []).toHaveLength(0);
  const edit = await student.from("alumni_profiles").update({ bio: "x" }).eq("id", alum!.id).select("id");
  expect(edit.data ?? []).toHaveLength(0);
  const other = await clientFor(CREDS.counsellor2.email, CREDS.counsellor2.password);
  expect((await other.from("buddy_requests").select("id").eq("id", req!.id)).data).toHaveLength(0);

  await page.close();
  const staff = await (await browser.newContext()).newPage();
  await loginAsCounsellor(staff);
  await staff.goto("/counsellor/alumni");
  const row = staff.locator("li", { hasText: reason });
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row.getByText("Approved")).toBeVisible();
  // Only a decision made after this request counts: earlier runs leave theirs.
  const { data: made } = await student.from("buddy_requests").select("created_at").eq("id", req!.id).single();
  await expect.poll(async () => (await student.from("notifications").select("title").eq("type", "buddy_decision").gte("created_at", made!.created_at)).data?.map((n) => n.title).join())
    .toContain("was approved");
  const { data: ping } = await counsellor.from("notifications").select("cta_href").eq("type", "buddy_request").limit(1);
  expect(ping![0].cta_href).toBe("/counsellor/alumni");
  await counsellor.from("buddy_requests").update({ status: "declined" }).eq("id", req!.id);
});

test("a made-up profile never offers LinkedIn, and mentoring hides when closed", async ({ page }) => {
  const db = await clientFor(CREDS.student.email, CREDS.student.password);
  const { data } = await db.from("alumni_profiles").select("id").eq("is_demo", true).eq("open_to_mentoring", false).limit(1).single();
  await loginAsStudent(page);
  await page.goto(`/student/alumni/${data!.id}`);
  await expect(page.getByText("Demo profile")).toBeVisible();
  await expect(page.getByRole("link", { name: /LinkedIn/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Request mentoring" })).toHaveCount(0);
  await page.getByRole("link", { name: "View university" }).click();
  await expect(page.getByRole("heading", { name: "Epicenter summary" })).toBeVisible();
});
