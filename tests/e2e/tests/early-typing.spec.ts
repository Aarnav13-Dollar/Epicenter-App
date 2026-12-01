import { test, expect } from "@playwright/test";
import { loginAsCounsellor } from "../support/auth";

// Type and choose before any JavaScript has arrived: Save must still see the text.
test("text typed before the page is interactive is not lost", async ({ page }) => {
  await loginAsCounsellor(page);
  let release = () => {}; const gate = new Promise<void>((r) => { release = r; });
  await page.route("**/_next/static/chunks/**", async (r) => { await gate; await r.continue(); });
  await page.goto("/counsellor/students/13000000-0000-0000-0000-000000000001/notes", { waitUntil: "commit" });
  const box = page.getByLabel("New meeting note");
  await box.fill("Typed early");
  release();
  await expect(page.getByRole("button", { name: "Save note" })).toBeEnabled();
  await expect(box).toHaveValue("Typed early");
});
