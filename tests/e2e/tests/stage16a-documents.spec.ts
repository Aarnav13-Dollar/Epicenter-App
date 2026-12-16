import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect, type Page } from "@playwright/test";
import { clientFor } from "../support/db";

// Stage 16 Agent A: Documents (item 2) and reading grades from a transcript
// (item 3), with Gemini off (EPICENTER_AI=off): the text of a generated PDF is
// read by rules into a draft, edited, confirmed, and only then saved.
// Fixtures: packages/db/tests/seed_stage16a_fixtures.sql.
const S1 = "16a00000-0000-0000-0000-000000000001";
const PASSWORD = "Test-Passw0rd!";
const email = (n: string) => `s16a-${n}@epicenter-test.dev`;
const shots = "/private/tmp/claude-501/s16-a";
const tag = Date.now().toString(36);

const here = dirname(fileURLToPath(import.meta.url));
const requireWeb = createRequire(resolve(here, "../../../apps/web/package.json"));

function reportCardPdf(): Promise<Buffer> {
  const PDFDocument = requireWeb("pdfkit");
  const doc = new PDFDocument({ size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((r) => doc.on("end", () => r(Buffer.concat(chunks))));
  doc.fontSize(16).text("Report Card", 50, 50);
  doc.fontSize(11).text("Academic Year 2026-27", 50, 80);
  doc.text("Term 1", 50, 110);
  [["Physics", "HL", "6"], ["Economics", "SL", "5"], ["Mathematics: Analysis and Approaches", "HL", "7"]].forEach((r, i) => {
    doc.text(r[0], 50, 140 + i * 20); doc.text(r[1], 330, 140 + i * 20); doc.text(r[2], 420, 140 + i * 20);
  });
  doc.end();
  return done;
}

async function login(page: Page, who: string, home: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.fill("#email", email(who));
  await page.fill("#password", PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`**${home}`);
}

test.describe.configure({ mode: "serial" });

test("student uploads a report card, reads grades into a draft, edits and confirms; grades are saved and linked", async ({ page }) => {
  const s1 = await clientFor(email("student1"), PASSWORD);
  await s1.from("student_grades").delete().eq("student_id", S1).eq("source", "transcript");
  await login(page, "student1", "/student/home");
  await page.getByRole("link", { name: "Documents" }).click();
  await expect(page.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Upload a document" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Category").selectOption("transcripts");
  await dialog.getByLabel("Title").fill(`Term 1 report ${tag}`);
  await dialog.getByLabel("File").setInputFiles({ name: "report.pdf", mimeType: "application/pdf", buffer: await reportCardPdf() });
  await dialog.getByRole("button", { name: "Upload" }).click();
  await expect(dialog).toBeHidden();
  const row = page.getByTestId("document-row").filter({ hasText: `Term 1 report ${tag}` });
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: /Read grades from this/ }).click();
  const draft = page.getByRole("dialog");
  await expect(draft.getByText("Nothing is saved until you confirm.", { exact: false })).toBeVisible();
  await expect(draft.getByLabel("Subject, row 1")).toHaveValue("Physics");
  await expect(draft.getByLabel("Grade, row 2")).toHaveValue("5");
  // Rules read it, so there is no AI badge.
  await expect(draft.getByText("AI-assisted")).toHaveCount(0);
  // Nothing saved yet.
  expect((await s1.from("student_grades").select("id").eq("student_id", S1).eq("source", "transcript")).data).toEqual([]);
  await draft.getByLabel("Grade, row 2").fill("6");
  const box = (await draft.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(4);
  await page.screenshot({ path: `${shots}/transcript-draft-1440.png` });
  await draft.getByRole("button", { name: "Confirm and save grades" }).click();
  await expect(draft.getByTestId("grades-result")).toContainText("3 grades saved");
  await draft.getByRole("button", { name: "Close" }).first().click();

  const { data: doc } = await s1.from("student_documents").select("id").eq("title", `Term 1 report ${tag}`).single();
  const { data: grades } = await s1.from("student_grades").select("subject, level, term, grade, source, source_document_id, ai_used").eq("student_id", S1).eq("source", "transcript").order("subject");
  expect(grades).toEqual([
    { subject: "Economics", level: "SL", term: "Term 1", grade: "6", source: "transcript", source_document_id: doc!.id, ai_used: false },
    { subject: "Mathematics: Analysis and Approaches", level: "HL", term: "Term 1", grade: "7", source: "transcript", source_document_id: doc!.id, ai_used: false },
    { subject: "Physics", level: "HL", term: "Term 1", grade: "6", source: "transcript", source_document_id: doc!.id, ai_used: false },
  ]);
  const { data: events } = await s1.from("student_events").select("type, payload").eq("student_id", S1).eq("type", "grades_imported").order("id", { ascending: false }).limit(1);
  expect((events![0]!.payload as { document_id: string }).document_id).toBe(doc!.id);
  await expect(page.getByTestId("grades-on-record")).toContainText("Physics HL");
  await expect(page.getByTestId("grades-on-record").getByRole("link", { name: `Term 1 report ${tag}` }).first()).toBeVisible();
  await page.screenshot({ path: `${shots}/student-documents-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${shots}/student-documents-390.png`, fullPage: true });
});

test("a file whose name lies about its type is refused", async ({ page }) => {
  await login(page, "student1", "/student/home");
  await page.goto("/student/documents");
  await page.getByRole("button", { name: "Upload a document" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Category").selectOption("certificates");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(64).fill(0)]);
  await dialog.getByLabel("File").setInputFiles({ name: "certificate.pdf", mimeType: "application/pdf", buffer: png });
  await dialog.getByRole("button", { name: "Upload" }).click();
  await expect(dialog.getByRole("alert")).toContainText("really a PNG");
});

test("the counsellor sees the upload as New with a checklist, and can mark it seen", async ({ page }) => {
  await login(page, "counsellor", "/counsellor/dashboard");
  await page.goto(`/counsellor/students/${S1}/documents`);
  await expect(page.getByRole("heading", { name: "Student documents" })).toBeVisible();
  const row = page.getByTestId("document-row").filter({ hasText: `Term 1 report ${tag}` });
  await expect(row.getByTestId("new-badge")).toBeVisible();
  await expect(page.getByTestId("documents-checklist")).toContainText("Passport & ID");
  await expect(page.getByTestId("documents-checklist")).toContainText("Missing");
  await page.screenshot({ path: `${shots}/counsellor-documents-1440.png`, fullPage: true });
  await page.getByRole("button", { name: "Mark all as seen" }).click();
  await expect(row.getByTestId("new-badge")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("document-row").filter({ hasText: `Term 1 report ${tag}` }).getByTestId("new-badge")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${shots}/counsellor-documents-390.png`, fullPage: true });
});

test("the parent sees released categories only", async ({ page }) => {
  const c = await clientFor(email("counsellor"), PASSWORD);
  await c.from("student_document_releases").upsert({ student_id: S1, category: "transcripts" }, { onConflict: "student_id,category", ignoreDuplicates: true });
  await c.from("student_document_releases").delete().eq("student_id", S1).eq("category", "certificates");
  await login(page, "parent", "/parent");
  await page.goto("/parent/profile");
  const section = page.getByTestId("family-documents");
  await expect(section.getByTestId("category-transcripts")).toBeVisible();
  await expect(section.getByTestId("category-certificates")).toHaveCount(0);
  await expect(section.getByTestId("category-recommendations")).toHaveCount(0);
  await expect(section.getByRole("button", { name: /Replace|Upload|Read grades/ })).toHaveCount(0);
  await page.screenshot({ path: `${shots}/parent-documents-1440.png`, fullPage: true });
});
