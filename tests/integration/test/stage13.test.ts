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
