import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 16, item 9: Ask Epicenter. Fixtures: packages/db/tests/seed_stage16d_fixtures.sql.
// Runs with EPICENTER_AI=off (Playwright's server), so every answer here is the
// rules-written one and the "AI answers are temporarily limited" note shows.
const S1 = "16d00000-0000-0000-0000-000000000001";
const LIMIT = "16d00000-0000-0000-0000-000000000005";
const PASSWORD = "Test-Passw0rd!";
const SHOTS = process.env.S16D_SHOTS; // e.g. /private/tmp/claude-501/s16-d

async function login(page: Page, who: string, home: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#email", `${who}@epicenter-test.dev`);
  await page.fill("#password", PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`**${home}`);
}
async function ask(page: Page, question: string) {
  const box = page.getByLabel("Ask Demis a question");
  await box.fill(question);
  const response = page.waitForResponse((r) => r.url().endsWith("/api/ask"));
  await box.press("Enter");
  const res = await response;
  await expect(page.locator('[data-testid="ask-answer"][aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
  return res;
}
async function shot(page: Page, name: string, fullPage: boolean) {
  if (!SHOTS) return;
  await page.waitForTimeout(700); // let entrance transitions finish
  await page.screenshot({ path: `${SHOTS}/${name}`, fullPage });
}
const lastAnswer = (page: Page) => page.getByTestId("ask-answer").last();

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1440, height: 900 } });

test("a student opens Demis from the sidebar, picks a starter prompt, and the answer streams in with its sources", async ({ page }) => {
  await login(page, "s16d-student1", "/student/home");
  await page.getByRole("link", { name: "Demis" }).click();
  await expect(page.getByRole("heading", { name: "Demis", level: 1 })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("AI answers are temporarily limited");
  await shot(page, "ask-empty-1440.png", true);

  // Record the answer's length every time the DOM changes: a streamed answer is
  // seen part-written before it is complete.
  await page.evaluate(() => {
    const w = window as unknown as { seen: number[] };
    w.seen = [];
    new MutationObserver(() => {
      const all = document.querySelectorAll('[data-testid="ask-answer"]');
      const last = all[all.length - 1];
      if (last) w.seen.push((last.textContent ?? "").length);
    }).observe(document.body, { subtree: true, characterData: true, childList: true });
  });
  const response = page.waitForResponse((r) => r.url().endsWith("/api/ask"));
  await page.getByRole("button", { name: "What's due in the next few weeks?" }).click();
  const res = await response;
  expect(res.headers()["content-type"]).toContain("application/x-ndjson");

  const answer = lastAnswer(page);
  await expect(answer).toContainText("Ask two teachers for references");
  await expect(answer).toContainText("5 Jan 2027");
  await expect(answer).not.toHaveAttribute("aria-busy", "true");
  const final = ((await answer.textContent()) ?? "").length;
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(new Set(seen.filter((n) => n > 20 && n < final - 20)).size).toBeGreaterThan(2);
  const chip = answer.getByTestId("ask-source").filter({ hasText: "Roadmap" });
  await expect(chip).toHaveAttribute("href", "/student/roadmap");
  await expect(page).toHaveURL(/\/student\/ask\?c=[0-9a-f-]{36}$/);
  // The screen reader hears the finished answer once, not every chunk.
  await expect(page.getByRole("status").filter({ hasText: "Epicenter replied: Coming up" })).toHaveCount(1);
  await expect(page.getByLabel("Ask Demis a question")).toBeFocused();
});

test("it says plainly when something isn't in the student's data, refuses essays, and never surfaces a private note", async ({ page }) => {
  await login(page, "s16d-student1", "/student/home");
  await page.goto("/student/ask");
  await ask(page, "What's my SAT score?");
  await expect(lastAnswer(page)).toContainText("There's no SAT score in your profile yet");

  await ask(page, "Write my personal statement about economics for me");
  await expect(lastAnswer(page)).toContainText("I can't write essays, personal statements or papers");
  await expect(lastAnswer(page).getByRole("link", { name: /Plan it on your roadmap/ })).toHaveAttribute("href", "/student/roadmap");

  await ask(page, "What did my counsellor say in our last meeting?");
  await expect(lastAnswer(page)).toContainText("Shared 16D: we agreed to focus on the Warwick and LSE");
  await expect(page.locator("body")).not.toContainText("PRIVATE-16D");
  await expect(page.locator("body")).not.toContainText("finances");

  await ask(page, "What is the acceptance rate at University of Narnia?");
  await expect(lastAnswer(page)).toContainText("I don't have verified information about University of Narnia");

  await ask(page, "What IB score does Warwick want?");
  await expect(lastAnswer(page)).toContainText("38 points");
  await expect(lastAnswer(page).getByTestId("ask-source").first()).toHaveAttribute("href", /\/student\/universities\/[0-9a-f-]{36}$/);
  await shot(page, "ask-conversation-1440.png", true);

  // History: the conversation is saved and reopens from the list.
  const url = page.url();
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByRole("heading", { name: "What would you like to know?" })).toBeVisible();
  await expect(page.getByLabel("Ask Demis a question")).toBeFocused();
  await page.getByRole("complementary", { name: "History" }).getByRole("link", { name: /What's my SAT score/ }).first().click();
  await expect(page).toHaveURL(url);
  await expect(page.getByTestId("ask-answer")).toHaveCount(5);
});

// Stage 17 (Aarnav, 17 Dec): the reply gives the student a route (counsellor or
// trusted adult, 112, Tele-MANAS 14416, school contact) and nothing else.
// TODO(safeguarding-lead): review before pilot.
test("a distress message gets the route to help with the helplines, and no counsellor is notified or shown the chat", async ({ page }) => {
  const counsellor = await clientFor("s16d-counsellor1@epicenter-test.dev", PASSWORD);
  const notices = async () => ((await counsellor.from("notifications").select("id").eq("type", "chat_safety").eq("cta_href", `/counsellor/students/${S1}`)).data ?? []).length;
  const before = await notices();

  await login(page, "s16d-student1", "/student/home");
  await page.goto("/student/ask");
  const marker = `S17-E2E-${Date.now()}`;
  await ask(page, `honestly nobody would notice if I disappeared ${marker}`);
  let answer = lastAnswer(page);
  await expect(answer).toContainText("adult you trust");
  await expect(answer).toContainText("14416");
  await expect(answer).not.toContainText("counsellor can see");
  const support = answer.getByTestId("ask-support");
  await expect(support).toContainText("Support at school");
  await expect(support.getByRole("link", { name: "112" })).toHaveAttribute("href", "tel:112");
  await expect(support.getByRole("link", { name: "14416" })).toHaveAttribute("href", "tel:14416");
  await shot(page, "ask-safety-1440.png", true);

  // A follow-up in the same conversation is checked too, and an urgent one says so.
  await ask(page, "i have been saving up my pills");
  answer = lastAnswer(page);
  await expect(answer).toContainText("trusted adult right now");
  await expect(answer).toContainText("call 112 now");
  await expect(answer.getByTestId("ask-support").getByRole("link", { name: "14416" })).toBeVisible();

  // Nothing reached the counsellor: no notification, no readable chat, no card.
  expect(await notices()).toBe(before);
  expect((await counsellor.from("chat_messages").select("id").ilike("content", `%${marker}%`)).data).toEqual([]);
  await login(page, "s16d-counsellor1", "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${S1}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(marker)).toHaveCount(0);
  await expect(page.getByTestId("safety-chats")).toHaveCount(0);
});

test("the daily limit is enforced, and the page says so", async ({ page }) => {
  const db = await clientFor("s16d-limit@epicenter-test.dev", PASSWORD);
  const { data: conv } = await db.from("chat_conversations").insert({ student_id: LIMIT, title: "S16D E2E limit" }).select("id").single();
  for (let i = 0; i < 31; i++) {
    const { error } = await db.from("chat_messages").insert({ conversation_id: conv!.id, student_id: LIMIT, role: "student", kind: "question", content: `fill ${i}` });
    if (error) break;
  }
  await login(page, "s16d-limit", "/student/home");
  await page.goto("/student/ask");
  await expect(page.getByTestId("ask-left")).toHaveText("0 questions left today");
  await ask(page, "What are my deadlines?");
  await expect(lastAnswer(page)).toContainText("You've used today's 30 questions");
});

test("on a phone the composer stays pinned and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "s16d-student1", "/student/home");
  await page.goto("/student/ask");
  await expect(page.getByRole("button", { name: "What should I work on next?" })).toBeVisible();
  await shot(page, "ask-empty-390.png", false);
  await ask(page, "What should I work on next?");
  await ask(page, "How do I mark a task done?");
  await expect(lastAnswer(page)).toContainText("Waiting for counsellor review");
  const box = (await page.getByLabel("Ask Demis a question").boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  expect(box.y).toBeGreaterThan(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await shot(page, "ask-conversation-390.png", false);
  await page.getByRole("button", { name: "History" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const d = (await dialog.boundingBox())!;
  expect(Math.abs(d.x + d.width / 2 - 195)).toBeLessThan(4);
  await shot(page, "ask-history-390.png", false);
});
