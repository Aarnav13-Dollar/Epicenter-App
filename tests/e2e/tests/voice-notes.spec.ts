import { test, expect } from "@playwright/test";
import { loginAsCounsellor, loginAsStudent } from "../support/auth";
import { clientFor, CREDS, STUDENT_ID } from "../support/db";

// Headless Chromium here never resolves a real microphone request, so the page
// gets a synthetic tone. MediaRecorder itself is the real one.
const fakeMic = () => {
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const out = ctx.createMediaStreamDestination();
    osc.connect(out);
    osc.start();
    return out.stream;
  };
};

// Gemini is stubbed at /api/voice; everything after the draft is real.
test("consent, record, private-by-default draft, nothing saved until Save", async ({ page }) => {
  test.setTimeout(90_000);
  const stamp = Date.now();
  const summary = `Voice draft ${stamp}`;
  const task = `Voice task ${stamp}`;
  const skipped = `Voice skipped ${stamp}`;
  const db = await clientFor(CREDS.counsellor.email, CREDS.counsellor.password);
  const draft = { transcript: "t", summary, decisions: [], actionItems: [{ title: task, category: "essay" }, { title: skipped, category: "other" }], sensitive: ["Family context"] };
  let calls = 0;
  await page.route("**/api/voice", (r) => {
    calls += 1;
    return calls === 1
      ? r.fulfill({ status: 502, json: { error: "We couldn't process the recording. It's still here, so you can try again." } })
      : r.fulfill({ json: { draft, note: summary } });
  });
  const saved = async () => (await db.from("notes").select("id, visibility, ai_cleaned, raw_text, recording_consent_at").eq("student_id", STUDENT_ID).eq("final_text", summary)).data!;
  const tasks = async () => (await db.from("tasks").select("title").eq("student_id", STUDENT_ID).in("title", [task, skipped])).data!;
  try {
    await page.addInitScript(fakeMic);
    await loginAsCounsellor(page);
    await page.goto(`/counsellor/students/${STUDENT_ID}/notes`);
    await page.getByRole("button", { name: "Record meeting" }).click();
    await expect(page.getByRole("dialog")).toContainText("never store");
    await page.getByRole("button", { name: /told the student/ }).click();
    await expect(page.getByText("Recording", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Resume" }).click();
    await page.getByRole("button", { name: "Stop and summarise" }).click();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("#note-text")).toHaveValue(summary);
    await expect(page.getByRole("radio", { name: "Counsellor only" })).toHaveAttribute("aria-checked", "true");
    expect(await saved()).toHaveLength(0);
    expect(await tasks()).toHaveLength(0);
    await page.getByLabel(task).check();
    await page.getByRole("button", { name: "Save note" }).click();
    await expect(page.locator("#note-text")).toHaveValue("", { timeout: 20_000 });
    const [note] = await saved();
    expect(note).toMatchObject({ visibility: "private", ai_cleaned: true });
    expect(note.recording_consent_at).not.toBeNull();
    expect(note.raw_text).not.toContain("Family context");
    expect(await tasks()).toEqual([{ title: task }]);
  } finally {
    await db.from("notes").delete().eq("student_id", STUDENT_ID).eq("final_text", summary);
    await db.from("tasks").delete().eq("student_id", STUDENT_ID).in("title", [task, skipped]);
  }
});

test("a student cannot dictate through the voice endpoint", async ({ page }) => {
  await loginAsStudent(page);
  const res = await page.request.post("/api/voice", { multipart: { studentId: STUDENT_ID, mode: "dictate", audio: { name: "a.webm", mimeType: "audio/webm", buffer: Buffer.from("x") } } });
  expect(res.status()).toBe(403);
});
