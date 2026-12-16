import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Stage 16 Phase 0: school years, year-scoped data, the event pipeline and the
// rollover, as real signed-in users (packages/db/tests/seed_stage16_fixtures.sql).
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const G11 = "16000000-0000-0000-0000-000000000011";
const G12 = "16000000-0000-0000-0000-000000000012";
const STUDENT1 = "11111111-1111-1111-1111-111111111111";
const STUDENT2 = "22222222-2222-2222-2222-222222222222";
const TEST_YEAR = "2098-99";
async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;

suite("Stage 16 foundation", () => {
  let s1: SupabaseClient, s2: SupabaseClient, c1: SupabaseClient, c2: SupabaseClient, head: SupabaseClient;
  beforeAll(async () => {
    [s1, s2, c1, c2, head] = await Promise.all(["rls-student1", "rls-student2", "rls-counsellor1", "rls-counsellor2", "rls-head"].map(as)) as SupabaseClient[] as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    await head.rpc("academic_year_discard", { p_label: TEST_YEAR });
  });
  afterAll(async () => {
    await head?.rpc("academic_year_discard", { p_label: TEST_YEAR });
    await s1?.from("student_grades").delete().eq("student_id", STUDENT1).eq("subject", "S16 Test Subject");
  });

  it("exactly one year is current and every signed-in user can read the years", async () => {
    const { data } = await s1.from("academic_years").select("label, is_current");
    expect((data ?? []).filter((y) => y.is_current)).toHaveLength(1);
  });

  it("a student reads only their own enrolment", async () => {
    const { data } = await s1.from("student_enrolments").select("student_id");
    expect(new Set((data ?? []).map((r) => r.student_id))).toEqual(new Set([STUDENT1]));
  });

  it("a counsellor reads only their caseload's enrolments", async () => {
    const { data } = await c2.from("student_enrolments").select("student_id").eq("student_id", STUDENT1);
    expect(data).toEqual([]);
    const { data: mine } = await c1.from("student_enrolments").select("student_id").eq("student_id", STUDENT1);
    expect(mine).toHaveLength(1);
  });

  it("new rows land in the current year without the writer naming it", async () => {
    const { data, error } = await s1.from("student_grades").insert({ student_id: STUDENT1, subject: "S16 Test Subject", level: "HL", term: "Final", grade: "6" }).select("academic_year_id").single();
    expect(error).toBeNull();
    const { data: cur } = await s1.from("academic_years").select("id").eq("is_current", true).single();
    expect(data!.academic_year_id).toBe(cur!.id);
  });

  it("grades: no one reads another student's, and no signed-in user can write an LMS grade", async () => {
    expect((await s2.from("student_grades").select("id").eq("student_id", STUDENT1)).data).toEqual([]);
    const lms = await s1.from("student_grades").insert({ student_id: STUDENT1, subject: "S16 LMS", grade: "7", source: "lms" });
    expect(lms.error).not.toBeNull();
    const other = await s2.from("student_grades").insert({ student_id: STUDENT1, subject: "S16 Other", grade: "7" });
    expect(other.error).not.toBeNull();
  });

  it("activities: a student can't read or write another student's", async () => {
    expect((await s2.from("student_activities").select("id").eq("student_id", STUDENT1)).data).toEqual([]);
    expect((await s2.from("student_activities").insert({ student_id: STUDENT1, title: "Not mine" })).error).not.toBeNull();
  });

  it("events: append-only, recorded as yourself, only for students you may act on", async () => {
    const ok = await s1.from("student_events").insert({ student_id: STUDENT1, type: "profile_updated", payload: { fields: ["test"] } }).select("id, actor_id").single();
    expect(ok.error).toBeNull();
    expect(ok.data!.actor_id).toBe(STUDENT1);
    expect((await s2.from("student_events").insert({ student_id: STUDENT1, type: "profile_updated" })).error).not.toBeNull();
    expect((await c2.from("student_events").insert({ student_id: STUDENT1, type: "profile_updated" })).error).not.toBeNull();
    expect((await s1.from("student_events").insert({ student_id: STUDENT1, type: "Bad Type" })).error).not.toBeNull();
    const upd = await s1.from("student_events").update({ type: "changed" }).eq("id", ok.data!.id).select("id");
    expect(upd.data ?? []).toEqual([]);
    expect((await s2.from("student_events").select("id").eq("student_id", STUDENT1)).data).toEqual([]);
  });

  it("only an administrator or the head can run the rollover", async () => {
    for (const c of [s1, c1]) {
      const { error } = await c.rpc("academic_year_rollover", { p_label: TEST_YEAR, p_start: "2098-08-01", p_end: "2099-06-30", p_commit: false });
      expect(error?.message).toMatch(/Only an administrator/);
    }
  });

  it("the dry run writes nothing", async () => {
    const before = (await head.from("academic_years").select("id")).data!.length;
    const { data, error } = await head.rpc("academic_year_rollover", { p_label: TEST_YEAR, p_start: "2098-08-01", p_end: "2099-06-30", p_commit: false, p_only: [G11, G12] });
    expect(error).toBeNull();
    expect(data).toMatchObject({ dry_run: true, to: TEST_YEAR, promote: [{ grade: 11, count: 1 }], leavers: [{ id: G12 }] });
    expect((await head.from("academic_years").select("id")).data!.length).toBe(before);
  });

  it("a committed run promotes, archives the leaver, keeps the past year and doesn't move the current year", async () => {
    const { data: cur } = await head.from("academic_years").select("id, label").eq("is_current", true).single();
    const { data, error } = await head.rpc("academic_year_rollover", { p_label: TEST_YEAR, p_start: "2098-08-01", p_end: "2099-06-30", p_commit: true, p_only: [G11, G12] });
    expect(error).toBeNull();
    expect(data).toMatchObject({ dry_run: false, promote: [{ grade: 11, count: 1 }] });
    const { data: enr } = await head.from("student_enrolments").select("student_id, grade, status, academic_years(label)").in("student_id", [G11, G12]);
    const rows = (enr ?? []).map((r) => [r.student_id, r.grade, r.status, (r.academic_years as unknown as { label: string }).label]);
    expect(rows).toEqual(expect.arrayContaining([[G11, 11, "promoted", cur!.label], [G11, 12, "active", TEST_YEAR], [G12, 12, "graduated", cur!.label]]));
    expect(rows.filter((r) => r[0] === G12)).toHaveLength(1);
    expect((await head.from("student_profiles").select("grade").eq("user_id", G11).single()).data!.grade).toBe(12);
    const { data: grads } = await head.from("graduates").select("student_id, consent_given, graduation_year").eq("student_id", G12);
    expect(grads).toEqual([expect.objectContaining({ student_id: G12, consent_given: false })]);
    expect((await head.from("academic_years").select("label").eq("is_current", true).single()).data!.label).toBe(cur!.label);
    const { data: ev } = await head.from("student_events").select("type").in("student_id", [G11, G12]).in("type", ["promoted", "graduated"]);
    expect(new Set((ev ?? []).map((e) => e.type))).toEqual(new Set(["promoted", "graduated"]));
  });

  it("the Journey shows both years, read through the viewer's own RLS", async () => {
    const { data } = await head.rpc("student_journey", { target: G11 });
    expect((data as { grade: number }[]).map((y) => y.grade)).toEqual([11, 12]);
    const { data: none } = await s1.rpc("student_journey", { target: G11 });
    expect(none).toEqual([]);
  });

  it("discarding the upcoming year puts everything back", async () => {
    const { data: n, error } = await head.rpc("academic_year_discard", { p_label: TEST_YEAR });
    expect(error).toBeNull();
    expect(n).toBe(2);
    expect((await head.from("student_profiles").select("grade").eq("user_id", G11).single()).data!.grade).toBe(11);
    expect((await head.from("graduates").select("id").eq("student_id", G12)).data).toEqual([]);
    expect((await head.from("student_enrolments").select("status").in("student_id", [G11, G12])).data!.map((r) => r.status)).toEqual(["active", "active"]);
  });
});
