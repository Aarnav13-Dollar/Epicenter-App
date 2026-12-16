import { describe, expect, it, vi } from "vitest";
import { composeEmail, deliverOutbox, devProvider, providerFromEnv, resendProvider, type OutboxRow } from "@epicenter/notify";
import { appUrl, cronAuthorized, schoolToday } from "./automation";

const row = (over: Partial<OutboxRow> = {}): OutboxRow => ({
  id: "r1", user_id: "u1", to_email: "s16f-student@epicenter-test.dev", category: "reminder", subject: "Reminder: Due tomorrow: Essay plan",
  body_text: "Hello Felix,\n\n- Due tomorrow: Essay plan", cta_path: "/student/roadmap", unsubscribe_token: "tok.reminder.abc", ...over,
});

describe("@epicenter/notify", () => {
  it("is in dev mode unless a real provider is fully configured, and dev mode never sends", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    for (const env of [{}, { EMAIL_PROVIDER: "resend" }, { RESEND_API_KEY: "re_x" }, { EMAIL_PROVIDER: "other", RESEND_API_KEY: "re_x" }]) {
      expect(providerFromEnv(env, () => {}).name).toBe("dev");
    }
    const logs: string[] = [];
    await devProvider((l) => logs.push(l)).send({ to: "a@b.dev", subject: "Hi", text: "secret body" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain("not sent");
    expect(logs[0]).not.toContain("secret body");
    vi.unstubAllGlobals();
  });

  it("selects Resend only with EMAIL_PROVIDER=resend and a key, and posts to its API", async () => {
    expect(providerFromEnv({ EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_x" }).name).toBe("resend");
    const f = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: "em_1" }) }));
    const r = await resendProvider("re_test", "Epicenter <x@y.dev>", f).send({ to: "a@b.dev", subject: "S", text: "T" });
    expect(r.id).toBe("em_1");
    const [url, init] = f.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_test");
    expect(JSON.parse(init.body)).toMatchObject({ to: ["a@b.dev"], subject: "S", text: "T" });
    const bad = vi.fn(async () => ({ ok: false, status: 422, json: async () => ({}) }));
    await expect(resendProvider("k", "f", bad).send({ to: "a", subject: "s", text: "t" })).rejects.toThrow("422");
  });

  it("adds the page link and a signed unsubscribe link to non-essential mail only", () => {
    const m = composeEmail(row(), "https://app.example/");
    expect(m.text).toContain("Open Epicenter: https://app.example/student/roadmap");
    expect(m.text).toContain("https://app.example/unsubscribe?t=tok.reminder.abc");
    expect(m.headers?.["List-Unsubscribe"]).toBe("<https://app.example/unsubscribe?t=tok.reminder.abc>");
    const essential = composeEmail(row({ category: "essential", unsubscribe_token: null }), "https://app.example");
    expect(essential.text).not.toContain("unsubscribe");
    expect(essential.headers?.["List-Unsubscribe"]).toBeUndefined();
  });

  it("delivers a batch, marks dev mail 'dev', and a failed send never stops the rest", async () => {
    const marks: { id: string; ok: boolean; provider: string }[] = [];
    let n = 0;
    const flaky = { name: "resend", send: async () => { if (n++ === 0) throw new Error("boom"); return { id: "x" }; } };
    const res = await deliverOutbox({ claim: async () => [row({ id: "a" }), row({ id: "b" })], mark: async (id, r) => { marks.push({ id, ok: r.ok, provider: r.provider }); }, provider: flaky, appUrl: "http://x" });
    expect(res).toEqual({ claimed: 2, delivered: 1, failed: 1 });
    expect(marks).toEqual([{ id: "a", ok: false, provider: "resend" }, { id: "b", ok: true, provider: "resend" }]);
    const devMarks: string[] = [];
    await deliverOutbox({ claim: async () => [row()], mark: async (_id, r) => { devMarks.push(r.provider); }, provider: devProvider(() => {}), appUrl: "http://x" });
    expect(devMarks).toEqual(["dev"]);
  });
});

describe("cron route helpers", () => {
  const secret = "s".repeat(32);
  it("accepts only the exact bearer secret, and never a short or missing secret", () => {
    expect(cronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(cronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(cronAuthorized(secret, secret)).toBe(false);
    expect(cronAuthorized(null, secret)).toBe(false);
    expect(cronAuthorized("Bearer short", "short")).toBe(false);
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
  });
  it("uses the school's date and a clean app URL", () => {
    expect(schoolToday(Date.UTC(2026, 11, 31, 19, 0))).toBe("2027-01-01");
    expect(schoolToday(Date.UTC(2026, 11, 31, 18, 0))).toBe("2026-12-31");
    expect(appUrl({ APP_URL: "https://a.dev/" })).toBe("https://a.dev");
    expect(appUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(appUrl({})).toBe("http://localhost:3000");
  });
});
