import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Stage 16 Agent F (item 12): reminders, weekly digest, email outbox, unsubscribe
// and the monthly family report, as real signed-in users
// (packages/db/tests/seed_stage16f_fixtures.sql). Each run picks a fresh
// far-future Monday that is also the 1st, so the whole daily job runs once
// (reminders + digest + report drafts) and keys never clash with an earlier run.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const COUNSELLOR = "16f00000-0000-0000-0000-000000000001";
const STUDENT = "16f00000-0000-0000-0000-000000000002";
const PARENT = "16f00000-0000-0000-0000-000000000003";
const STUDENT2 = "16f00000-0000-0000-0000-000000000006";
const MILESTONE = "16f00000-0000-0000-0000-0000000000a1";
const MILESTONE2 = "16f00000-0000-0000-0000-0000000000a2";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const add = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
function freshDate(): string {
  const all: string[] = [];
  for (let y = 2200; y < 2900; y++) for (let m = 0; m < 12; m++) { const d = new Date(Date.UTC(y, m, 1)); if (d.getUTCDay() === 1) all.push(iso(d)); }
  return all[Math.floor(Math.random() * all.length)]!;
}
const anon = () => createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
async function as(name: string): Promise<SupabaseClient> {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email: `${name}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${name}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;

suite("Stage 16 F: automation", () => {
  const D = freshDate(); const prevMonth = add(D, -1).slice(0, 8) + "01"; const tag = `S16F${D.replace(/-/g, "")}`;
  const started = new Date(Date.now() - 5_000).toISOString();
  let admin: SupabaseClient, c: SupabaseClient, s: SupabaseClient, s2: SupabaseClient, p: SupabaseClient, pNo: SupabaseClient, other: SupabaseClient;
  const tasks: string[] = []; const notes: string[] = []; let appId = "", entryId = "", reportId = "";
  const t = (title: string) => `${tag} ${title}`;

  beforeAll(async () => {
    [admin, c, s, s2, p, pNo, other] = await Promise.all(["s16f-admin", "s16f-counsellor", "s16f-student", "s16f-student2", "s16f-parent", "s16f-parent-noconsent", "rls-student1"].map(as)) as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    await s.from("notification_settings").upsert({ user_id: STUDENT, in_app_reminders: true, email_reminders: true, email_digest: true, email_reports: true });
    const base = { milestone_id: MILESTONE, student_id: STUDENT, category: "other" };
    const rows = [
      { ...base, title: t("Due in a week"), assignee: "student", status: "not_started", due_date: add(D, 7) },
      { ...base, title: t("Due tomorrow"), assignee: "student", status: "in_progress", due_date: add(D, 1) },
      { ...base, title: t("Overdue"), assignee: "student", status: "not_started", due_date: add(D, -2) },
      { ...base, title: t("Counsellor own task"), assignee: "counsellor", status: "not_started", due_date: add(D, 1) },
      { ...base, title: t("Far off"), assignee: "student", status: "not_started", due_date: add(D, 20) },
      { ...base, title: t("Old backlog"), assignee: "student", status: "not_started", due_date: add(D, -40) },
      { ...base, title: t("Stalled"), assignee: "student", status: "pending_review", due_date: add(D, -10), pending_review_at: `${add(D, -5)}T06:00:00Z` },
      { ...base, title: t("Done last month"), assignee: "student", status: "complete", due_date: add(D, -20), confirmed_at: `${add(D, -15)}T06:00:00Z`, confirmed_by: COUNSELLOR },
    ];
    const { data, error } = await c.from("tasks").insert(rows).select("id");
    if (error) throw new Error(error.message);
    tasks.push(...(data ?? []).map((r) => r.id as string));
    const { data: e, error: ee } = await c.from("shortlist_entries").insert({ student_id: STUDENT, university_name: `${tag} University`, status: "approved", suggested_by: "counsellor", deadline: add(D, 30) }).select("id").single();
    if (ee) throw new Error(ee.message);
    entryId = e!.id;
    const { data: a, error: ae } = await c.from("applications").insert({ shortlist_entry_id: entryId, student_id: STUDENT, status: "preparing" }).select("id").single();
    if (ae) throw new Error(ae.message);
    appId = a!.id;
    const rq = await c.from("application_requirements").insert({ application_id: appId, title: `${tag} essay`, requirement_type: "essay", status: "awaiting_student" });
    if (rq.error) throw new Error(rq.error.message);
    const at = `${add(D, -10)}T06:00:00Z`;
    const { data: n, error: ne } = await c.from("notes").insert([
      { student_id: STUDENT, author_id: COUNSELLOR, visibility: "family", type: "meeting", raw_text: "x", final_text: `${tag} FAMILYOK steady progress`, created_at: at },
      { student_id: STUDENT, author_id: COUNSELLOR, visibility: "private", type: "meeting", raw_text: "x", final_text: `${tag} PRIVATESECRET worried about home`, created_at: at },
      { student_id: STUDENT, author_id: COUNSELLOR, visibility: "shared", type: "meeting", raw_text: "x", final_text: `${tag} STUDENTONLY essay ideas`, created_at: at },
    ]).select("id");
    if (ne) throw new Error(ne.message);
    notes.push(...(n ?? []).map((r) => r.id as string));
  });

  afterAll(async () => {
    await s?.from("notification_settings").upsert({ user_id: STUDENT, in_app_reminders: true, email_reminders: true, email_digest: true, email_reports: true });
    if (tasks.length) await c.from("tasks").delete().in("id", tasks);
    if (notes.length) await c.from("notes").delete().in("id", notes);
    if (appId) await c.from("applications").delete().eq("id", appId);
    if (entryId) await c.from("shortlist_entries").delete().eq("id", entryId);
  });

  it("only an administrator or the head can run the job; counsellors, students and anonymous callers can't", async () => {
    for (const x of [c, s, p, anon()]) expect((await x.rpc("run_daily_automation", { p_today: D, p_only: [STUDENT] })).error).not.toBeNull();
    expect((await anon().rpc("automation_run_daily", { p_token: "x".repeat(40), p_today: null })).error).not.toBeNull();
    expect((await anon().rpc("set_automation_enabled", { p_on: true })).error).not.toBeNull();
    expect((await c.rpc("set_automation_enabled", { p_on: true })).error).not.toBeNull();
  });

  it("the scheduler on a fixture date produces exactly the expected reminders, digest and draft, and a second run adds none", async () => {
    const { data, error } = await admin.rpc("run_daily_automation", { p_today: D, p_only: [STUDENT, COUNSELLOR] });
    expect(error).toBeNull();
    expect(data).toMatchObject({ reminders: { reminders: 5, notifications: 5, emails: 1 }, digest: { digests: 1, emails: 1 }, reports: { drafts: 1 } });
    const { data: mine } = await s.from("notifications").select("type, title").gte("created_at", started).like("title", `%${tag}%`);
    expect((mine ?? []).map((n) => n.title).sort()).toEqual([`${tag} University: 1 requirement still to do`, `Due in 7 days: ${t("Due in a week")}`, `Due tomorrow: ${t("Due tomorrow")}`, `Overdue: ${t("Overdue")}`].sort());
    const { data: theirs } = await c.from("notifications").select("type, title").gte("created_at", started);
    expect((theirs ?? []).map((n) => n.type).sort()).toEqual(["reminder_task_stalled", "reports_ready", "weekly_digest"]);
    expect((theirs ?? []).find((n) => n.type === "reminder_task_stalled")!.title).toBe(`Waiting for your review: ${t("Stalled")}`);

    const again = await admin.rpc("run_daily_automation", { p_today: D, p_only: [STUDENT, COUNSELLOR] });
    expect(again.data).toMatchObject({ reminders: { reminders: 0, notifications: 0, emails: 0 }, digest: { digests: 0 }, reports: { drafts: 0 } });
    expect((await s.from("notifications").select("id").gte("created_at", started).like("title", `%${tag}%`)).data).toHaveLength(4);
  });

  it("email is queued in the outbox, one per student per run; dev-mode delivery logs it and never sends", async () => {
    const { data: mail } = await s.from("email_outbox").select("id, category, subject, body_text, status, unsubscribe_token").gte("created_at", started).eq("category", "reminder");
    expect(mail).toHaveLength(1);
    expect(mail![0]!.status).toBe("queued");
    expect(mail![0]!.body_text).toContain(t("Due tomorrow"));
    expect(mail![0]!.body_text).not.toContain(t("Counsellor own task"));
    expect(mail![0]!.body_text).not.toContain(t("Old backlog"));
    expect(mail![0]!.unsubscribe_token).toMatch(new RegExp(`^${STUDENT}\\.reminder\\.[0-9a-f]{64}$`));
    // Nobody but the cron token or an administrator can claim mail.
    for (const x of [s, c, anon()]) expect((await x.rpc("outbox_claim", { p_token: "y".repeat(40), p_limit: 5, p_users: [STUDENT] })).error).not.toBeNull();
    const { data: claimed, error } = await admin.rpc("outbox_claim", { p_token: null, p_limit: 50, p_users: [STUDENT, COUNSELLOR] });
    expect(error).toBeNull();
    for (const r of claimed as { id: string }[]) await admin.rpc("outbox_mark", { p_token: null, p_id: r.id, p_ok: true, p_provider: "dev" });
    const { data: after } = await s.from("email_outbox").select("status, provider, sent_at").eq("id", mail![0]!.id).single();
    expect(after).toMatchObject({ status: "logged", provider: "dev" });
  });

  it("the draft's facts hold released family notes only, never private or student-only notes, and no one outside staff sees it", async () => {
    const { data: r } = await c.from("monthly_reports").select("id, facts, body, status, source").eq("student_id", STUDENT).eq("month", prevMonth).single();
    reportId = r!.id;
    expect(r).toMatchObject({ status: "draft", source: "scheduled" });
    const all = JSON.stringify(r!.facts) + r!.body;
    expect(all).toContain("FAMILYOK");
    expect(all).not.toContain("PRIVATESECRET");
    expect(all).not.toContain("STUDENTONLY");
    expect(all).not.toContain(t("Counsellor own task"));
    expect((r!.facts as { done: string[] }).done).toEqual([t("Done last month")]);
    expect((await p.rpc("family_monthly_reports", { target: STUDENT })).data).not.toContainEqual(expect.objectContaining({ id: reportId }));
    expect((await s.rpc("family_monthly_reports", { target: STUDENT })).data).not.toContainEqual(expect.objectContaining({ id: reportId }));
    for (const x of [s, p, s2, other]) expect((await x.from("monthly_reports").select("id").eq("id", reportId)).data ?? []).toEqual([]);
  });

  it("a parent report is never sent without approval: facts and the family send can't be set by hand", async () => {
    expect((await c.from("monthly_reports").update({ facts: { done: ["PRIVATESECRET"] } }).eq("id", reportId)).error).not.toBeNull();
    expect((await c.from("monthly_reports").update({ sent_to_family_at: new Date().toISOString() }).eq("id", reportId)).error).not.toBeNull();
    expect((await c.from("monthly_reports").insert({ student_id: STUDENT2, month: prevMonth, facts: { done: ["x"] }, body: "x" })).error).not.toBeNull();
    // A direct release reaches the student only (the old path); the family still sees nothing.
    await c.from("monthly_reports").update({ status: "released" }).eq("id", reportId);
    expect((await p.rpc("family_monthly_reports", { target: STUDENT })).data).not.toContainEqual(expect.objectContaining({ id: reportId }));
    await c.from("monthly_reports").update({ status: "draft" }).eq("id", reportId);
    for (const x of [admin, s, p]) expect((await x.rpc("approve_monthly_report", { p_id: reportId, p_body: "Not allowed" })).error).not.toBeNull();
    expect((await p.from("notifications").select("id").eq("type", "monthly_report").gte("created_at", started)).data).toEqual([]);
  });

  it("approval sends it to the student and the consenting parent only, in-app and by email", async () => {
    const body = `${tag} Reviewed: a steady month.`;
    const { data, error } = await c.rpc("approve_monthly_report", { p_id: reportId, p_body: body });
    expect(error).toBeNull();
    expect(data).toEqual({ parents: 1 });
    const seen = (await p.rpc("family_monthly_reports", { target: STUDENT })).data as { id: string; body: string }[];
    expect(seen.find((x) => x.id === reportId)?.body).toBe(body);
    expect((await pNo.rpc("family_monthly_reports", { target: STUDENT })).data).toBeNull();
    expect((await p.from("notifications").select("cta_href").eq("type", "monthly_report").gte("created_at", started)).data).toHaveLength(1);
    expect((await pNo.from("notifications").select("id").eq("type", "monthly_report").gte("created_at", started)).data).toEqual([]);
    expect((await s.from("notifications").select("id").eq("type", "monthly_report").gte("created_at", started)).data).toHaveLength(1);
    const { data: pm } = await p.from("email_outbox").select("category, body_text").gte("created_at", started);
    expect(pm).toHaveLength(1);
    expect(pm![0]!.body_text).toContain(body);
    expect((await pNo.from("email_outbox").select("id").gte("created_at", started)).data).toEqual([]);
    expect((await c.rpc("approve_monthly_report", { p_id: reportId, p_body: "again" })).error?.message).toContain("already sent");
  });

  it("unsubscribe: a signed link works without login, a tampered one doesn't, and later reminders skip email", async () => {
    const { data: mail } = await s.from("email_outbox").select("unsubscribe_token").gte("created_at", started).eq("category", "reminder").single();
    const token = mail!.unsubscribe_token as string;
    expect((await anon().rpc("email_unsubscribe", { p_token: token.slice(0, -1) + (token.endsWith("0") ? "1" : "0") })).data).toBeNull();
    expect((await anon().rpc("email_unsubscribe", { p_token: token.replace(".reminder.", ".report.") })).data).toBeNull();
    expect((await anon().rpc("email_unsubscribe", { p_token: token })).data).toBe("reminder");
    expect((await s.from("notification_settings").select("email_reminders, email_reports").single()).data).toEqual({ email_reminders: false, email_reports: true });
    const { data: n } = await c.from("tasks").insert({ milestone_id: MILESTONE, student_id: STUDENT, category: "other", title: t("After unsubscribe"), assignee: "student", status: "not_started", due_date: add(D, 8) }).select("id").single();
    tasks.push(n!.id);
    const { data } = await admin.rpc("run_reminders", { p_today: add(D, 1), p_only: [STUDENT] });
    expect(data).toMatchObject({ reminders: 1, notifications: 1, emails: 0 });
  });

  it("settings are the user's own, and in-app reminders can be turned off", async () => {
    expect((await s2.from("notification_settings").upsert({ user_id: STUDENT, in_app_reminders: false })).error).not.toBeNull();
    expect((await s2.from("notification_settings").select("user_id").eq("user_id", STUDENT)).data).toEqual([]);
    await s2.from("notification_settings").upsert({ user_id: STUDENT2, in_app_reminders: false, email_reminders: false });
    const { data: n } = await c.from("tasks").insert({ milestone_id: MILESTONE2, student_id: STUDENT2, category: "other", title: t("Quiet"), assignee: "student", status: "not_started", due_date: add(D, 3) }).select("id").single();
    tasks.push(n!.id);
    const { data } = await admin.rpc("run_reminders", { p_today: D, p_only: [STUDENT2] });
    expect(data).toMatchObject({ reminders: 1, notifications: 0, emails: 0 });
    await s2.from("notification_settings").upsert({ user_id: STUDENT2, in_app_reminders: true, email_reminders: true });
  });
});
