import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

// Stage 13 RLS boundaries, as real signed-in users (packages/db/tests/seed_stage13_fixtures.sql).
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const S13 = "13000000-0000-0000-0000-000000000001";
async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;
const rows = async (q: PromiseLike<{ data: unknown[] | null }>) => (await q).data ?? [];

suite("Stage 13 item 1: assessments and Compass", () => {
  let student: SupabaseClient, other: SupabaseClient, c1: SupabaseClient, c2: SupabaseClient, admin: SupabaseClient, parent: SupabaseClient;
  beforeAll(async () => {
    [student, other, c1, c2, admin, parent] = await Promise.all(["s13-student", "rls-student2", "rls-counsellor1", "rls-counsellor2", "s13-admin", "s13-parent-other"].map(as));
    // Known state: at least one completed attempt and one staff Compass.
    const { data: open } = await student.from("assessment_attempts").select("id").eq("assessment_id", "reasoning-v1").eq("status", "in_progress").maybeSingle();
    const attempt = open ?? (await student.from("assessment_attempts").insert({ student_id: S13, assessment_id: "reasoning-v1" }).select("id").single()).data;
    await student.from("assessment_responses").upsert({ attempt_id: attempt!.id, item_id: "reasoning-v1-01", value: "F" });
    const done = await student.rpc("complete_assessment", { target: attempt!.id });
    if (done.error) throw new Error(done.error.message);
  });

  it("nobody can read the answer keys", async () => {
    for (const c of [student, c1, admin]) expect(await rows(c.from("assessment_item_keys").select("*"))).toEqual([]);
  });
  it("a student cannot read their own results; their counsellor can", async () => {
    expect(await rows(student.from("assessment_results").select("*"))).toEqual([]);
    expect((await rows(c1.from("assessment_results").select("*").eq("student_id", S13))).length).toBeGreaterThan(0);
  });
  it("scores are computed by the server: one keyed answer is one point", async () => {
    const { data } = await c1.from("assessment_results").select("scores").eq("student_id", S13).eq("assessment_key", "reasoning").order("created_at", { ascending: false }).limit(1).single();
    expect(data!.scores).toMatchObject({ verbal: { raw: 1, max: 4, items: 4 }, spatial: { raw: 0, max: 4 } });
  });
  it("a student cannot write a result, complete someone else's attempt, or finish one by update", async () => {
    const { data: a } = await student.from("assessment_attempts").select("id").eq("status", "complete").limit(1).single();
    expect((await student.from("assessment_results").insert({ attempt_id: a!.id, student_id: S13, assessment_key: "reasoning", scores: {} })).error).not.toBeNull();
    expect((await other.rpc("complete_assessment", { target: a!.id })).error).not.toBeNull();
    expect(await rows(student.from("assessment_attempts").update({ status: "in_progress" }).eq("id", a!.id).select())).toEqual([]);
  });
  it("a finished attempt takes no more answers", async () => {
    const { data: a } = await student.from("assessment_attempts").select("id").eq("status", "complete").limit(1).single();
    expect((await student.from("assessment_responses").insert({ attempt_id: a!.id, item_id: "reasoning-v1-02", value: "A" })).error).not.toBeNull();
  });
  it("a client cannot move the clock", async () => {
    const { data } = await student.from("assessment_attempts").insert({ student_id: S13, assessment_id: "reasoning-v1", started_at: "2020-01-01", expires_at: "2099-01-01" }).select("id, started_at, expires_at").single();
    expect(Date.parse(data!.expires_at) - Date.parse(data!.started_at)).toBe(960_000);
    await student.rpc("complete_assessment", { target: data!.id });
  });
  it("another student, another counsellor, a parent and the Epicenter admin see nothing", async () => {
    for (const c of [other, c2, parent, admin])
      for (const t of ["assessment_attempts", "assessment_responses", "assessment_results", "student_compass", "compass_releases"])
        expect(await rows(t === "assessment_responses" ? c.from(t).select("item_id, assessment_attempts!inner(student_id)").eq("assessment_attempts.student_id", S13) : c.from(t).select("*").eq("student_id", S13)), t).toEqual([]);
  });
  it("a student cannot read the staff Compass or release one to themselves", async () => {
    expect((await student.from("compass_releases").insert({ student_id: S13, version: 999, content: {}, ai_used: false, released_by: S13 })).error).not.toBeNull();
    await c1.from("student_compass").insert({ student_id: S13, version: Math.floor(Date.now() / 1000), evidence: { evidence: [], riasec: null, reasoning: null }, counsellor_content: { summary: [], interests: [], style: [], reasoning: [], gap: null, bridges: [], starters: [] }, student_draft: { summary: [], interests: [], style: [], reasoning: [], gap: null, bridges: [], starters: [] }, ai_used: false });
    expect(await rows(student.from("student_compass").select("*"))).toEqual([]);
  });
});

suite("Stage 13: the Epicenter admin reads no student data", () => {
  it("across every table that holds any", async () => {
    const admin = await as("s13-admin");
    for (const t of ["student_profiles", "notes", "tasks", "roadmap_milestones", "shortlist_entries", "student_priorities", "applications", "application_requirements", "documents", "calendar_events",
      "forms", "form_assignments", "form_responses", "student_signals", "risk_flags", "stalled_task_alerts", "reassignment_snapshots", "ai_action_log", "counsellor_caseloads", "recommendation_runs", "buddy_requests"])
      expect(await rows(admin.from(t).select("*")), t).toEqual([]);
    expect(await rows(admin.from("users").select("id").neq("email", "s13-admin@epicenter-test.dev"))).toEqual([]);
  });
  it("and neither new role can be taken by a signed-in user", async () => {
    for (const who of ["s13-student", "rls-counsellor1"]) {
      const c = await as(who); const { data: { user } } = await c.auth.getUser();
      for (const role of ["epicenter_admin", "parent"]) await c.from("users").update({ role }).eq("id", user!.id);
      const { data } = await c.from("users").select("role").eq("id", user!.id).single();
      expect(["student", "counsellor"]).toContain(data!.role);
    }
  });
});

suite("Stage 13 item 2: opportunities", () => {
  let admin: SupabaseClient, student: SupabaseClient, c1: SupabaseClient, parent: SupabaseClient;
  const SCHOOL = "5c000000-0000-0000-0000-000000000001";
  const base = { organiser: "RLS test", type: "competition", subjects: ["economics"], vertical: "academic", effort_hours: 5, registration_url: "https://example.org/a", source_url: "https://example.org/a" };
  const ensure = async (c: SupabaseClient, row: Record<string, unknown>) => {
    const { data } = await c.from("opportunities").select("id").eq("title", row.title as string).maybeSingle();
    const r = data ? await c.from("opportunities").update(row).eq("id", data.id).select("id").single() : await c.from("opportunities").insert({ ...base, ...row }).select("id").single();
    if (r.error) throw new Error(r.error.message);
    return r.data.id as string;
  };
  beforeAll(async () => { [admin, student, c1, parent] = await Promise.all(["s13-admin", "s13-student", "rls-counsellor1", "s13-parent-other"].map(as)); });

  it("nothing reaches a student or counsellor until it is approved", async () => {
    const id = await ensure(admin, { title: "RLS pending global", status: "pending", scope: "global" });
    for (const c of [student, c1, parent]) expect(await rows(c.from("opportunities").select("id").eq("id", id))).toEqual([]);
    await admin.from("opportunities").update({ status: "approved" }).eq("id", id);
    expect(await rows(student.from("opportunities").select("id").eq("id", id))).toHaveLength(1);
    const { data } = await admin.from("opportunities").select("verified_at, verified_by").eq("id", id).single();
    expect(data!.verified_at).not.toBeNull(); expect(data!.verified_by).toBe("13000000-0000-0000-0000-000000000004");
    await admin.from("opportunities").update({ status: "rejected" }).eq("id", id);
    expect(await rows(student.from("opportunities").select("id").eq("id", id))).toEqual([]);
  });
  it("a school entry belongs to the school: the admin can't see it, and approval is the school's", async () => {
    const id = await ensure(c1, { title: "RLS school entry", status: "pending", scope: "school", school_id: SCHOOL });
    expect(await rows(admin.from("opportunities").select("id").eq("id", id))).toEqual([]);
    expect(await rows(student.from("opportunities").select("id").eq("id", id))).toEqual([]);
    await c1.from("opportunities").update({ status: "approved" }).eq("id", id);
    expect(await rows(student.from("opportunities").select("id").eq("id", id))).toHaveLength(1);
    await c1.from("opportunities").update({ status: "rejected" }).eq("id", id);
  });
  it("hiding a global entry removes it for that school's students only through RLS", async () => {
    const { data } = await student.from("opportunities").select("id").eq("scope", "global").limit(1).single();
    await c1.from("opportunity_hides").upsert({ opportunity_id: data!.id, school_id: SCHOOL });
    expect(await rows(student.from("opportunities").select("id").eq("id", data!.id))).toEqual([]);
    await c1.from("opportunity_hides").delete().eq("opportunity_id", data!.id);
    expect(await rows(student.from("opportunities").select("id").eq("id", data!.id))).toHaveLength(1);
  });
  it("students and parents can't add, edit, hide or flag; counsellors can't touch the global list", async () => {
    const { data } = await student.from("opportunities").select("id").eq("scope", "global").limit(1).single();
    for (const c of [student, parent]) {
      expect((await c.from("opportunities").insert({ ...base, title: "x injected", scope: "global" })).error).not.toBeNull();
      expect((await c.from("opportunity_hides").insert({ opportunity_id: data!.id, school_id: SCHOOL })).error).not.toBeNull();
      expect((await c.from("opportunity_flags").insert({ opportunity_id: data!.id, reason: "other" })).error).not.toBeNull();
    }
    expect((await c1.from("opportunities").insert({ ...base, title: "x injected", scope: "global" })).error).not.toBeNull();
    expect(await rows(c1.from("opportunities").update({ title: "hacked" }).eq("id", data!.id).select())).toEqual([]);
  });
  it("a passed deadline rolls to next cycle and the sweep does not count as verification", async () => {
    const id = await ensure(admin, { title: "RLS expiring", status: "approved", scope: "global", recurring: true, deadline: "2026-01-02" });
    const before = (await admin.from("opportunities").select("verified_at").eq("id", id).single()).data!.verified_at;
    await student.rpc("expire_opportunities");
    const { data } = await admin.from("opportunities").select("deadline, last_deadline, status, verified_at").eq("id", id).single();
    expect(data).toEqual({ deadline: null, last_deadline: "2026-01-02", status: "approved", verified_at: before });
    await admin.from("opportunities").update({ status: "rejected" }).eq("id", id);
  });
  it("nobody can move themselves to another school", async () => {
    const { data: { user } } = await c1.auth.getUser();
    expect((await c1.from("users").update({ school_id: null }).eq("id", user!.id)).error).not.toBeNull();
  });
});

suite("Stage 13 item 3: Profile Builder", () => {
  let student: SupabaseClient, locked: SupabaseClient, c1: SupabaseClient, c2: SupabaseClient, parent: SupabaseClient, admin: SupabaseClient;
  const LOCKED = "11111111-1111-1111-1111-111111111111";
  const content = (items: unknown[]) => ({ stage: {}, gaps: [], items });
  beforeAll(async () => { [student, locked, c1, c2, parent, admin] = await Promise.all(["s13-student", "rls-student1", "rls-counsellor1", "rls-counsellor2", "s13-parent-other", "s13-admin"].map(as)); });

  it("is locked in the database until one test is complete", async () => {
    expect((await locked.from("profile_plans").insert({ student_id: LOCKED, context_hash: "x", content: content([]) })).error).not.toBeNull();
    expect((await locked.rpc("add_plan_item", { item_key: "act:cas-project" })).error).not.toBeNull();
  });
  it("accepting adds one task that is not started, with the verified link, once", async () => {
    const { data: o } = await student.from("opportunities").select("id, title, registration_url, deadline").not("deadline", "is", null).limit(1).single();
    const key = `opp:${o!.id}`;
    await student.from("profile_plans").upsert({ student_id: S13, context_hash: "t", content: content([{ key, title: "forged title", type: "competition", vertical: "academic", date: "2099-01-01", url: "https://evil.example" }]) });
    const a = await student.rpc("add_plan_item", { item_key: key }); const b = await student.rpc("add_plan_item", { item_key: key });
    expect(a.error).toBeNull(); expect(b.data).toBe(a.data);
    const { data: t } = await student.from("tasks").select("title, status, link_url, due_date, confirmed_by").eq("id", a.data).single();
    expect(t).toEqual({ title: o!.title, status: "not_started", link_url: o!.registration_url, due_date: o!.deadline, confirmed_by: null });
    expect((await student.from("tasks").update({ status: "complete" }).eq("id", a.data)).error).not.toBeNull();
    await c1.from("tasks").delete().eq("id", a.data);
  });
  it("only what is in the plan can be added, and students still can't insert tasks", async () => {
    expect((await student.rpc("add_plan_item", { item_key: "act:not-there" })).error).not.toBeNull();
    expect((await student.from("tasks").insert({ student_id: S13, title: "x" })).error).not.toBeNull();
  });
  it("overrides are the counsellor's", async () => {
    expect((await student.from("plan_overrides").insert({ student_id: S13, item_key: "act:cas-project", action: "pin" })).error).not.toBeNull();
    expect((await c2.from("plan_overrides").insert({ student_id: S13, item_key: "act:cas-project", action: "pin" })).error).not.toBeNull();
  });
  it("a report is invisible to the student until released", async () => {
    const month = "2020-01-01";
    await c1.from("monthly_reports").upsert({ student_id: S13, month, facts: {}, body: "Draft body", status: "draft" }, { onConflict: "student_id,month" });
    expect(await rows(student.from("monthly_reports").select("*").eq("month", month))).toEqual([]);
    expect((await student.from("monthly_reports").insert({ student_id: S13, month: "2020-02-01", facts: {}, body: "x" })).error).not.toBeNull();
    await c1.from("monthly_reports").update({ status: "released" }).eq("student_id", S13).eq("month", month);
    expect(await rows(student.from("monthly_reports").select("*").eq("month", month))).toHaveLength(1);
    await c1.from("monthly_reports").update({ status: "draft" }).eq("student_id", S13).eq("month", month);
  });
  it("other students, other counsellors, unlinked parents and the admin see none of it", async () => {
    for (const c of [locked, c2, parent, admin]) for (const t of ["profile_plans", "plan_overrides", "monthly_reports"]) expect(await rows(c.from(t).select("*").eq("student_id", S13)), t).toEqual([]);
  });
});
