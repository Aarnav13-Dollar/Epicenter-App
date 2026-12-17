import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Stage 17 B: the funding answers on student_profiles (0094) and the verified
// reference tables (0095–0098), as real signed-in RLS fixture users. Never the
// demo students. Every student-profile change is restored afterwards.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const STUDENT = "11111111-1111-1111-1111-111111111111"; // rls-student1, on rls-counsellor1's caseload
async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;
const FIELDS = "citizenships, residency, family_income_band, prestige_priority, career_interest";

suite("Stage 17 B: funding profile fields and reference data", () => {
  let student: SupabaseClient, counsellor: SupabaseClient, otherCounsellor: SupabaseClient, otherStudent: SupabaseClient, parent: SupabaseClient;
  let original: Record<string, unknown> | null = null;
  beforeAll(async () => {
    [student, counsellor, otherCounsellor, otherStudent, parent] = await Promise.all(
      ["rls-student1", "rls-counsellor1", "rls-counsellor2", "rls-student2", "s13-parent"].map(as),
    ) as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    original = (await student.from("student_profiles").select(FIELDS).eq("user_id", STUDENT).single()).data;
  });
  afterAll(async () => { if (original) await student.from("student_profiles").update(original).eq("user_id", STUDENT); });

  it("the student saves their own answers and reads them back", async () => {
    const answers = { citizenships: ["India", "OCI"], residency: "India", family_income_band: "prefer_not_to_say", prestige_priority: "high", career_interest: "S17B-IT policy research" };
    const { error } = await student.from("student_profiles").update(answers).eq("user_id", STUDENT);
    expect(error).toBeNull();
    expect((await student.from("student_profiles").select(FIELDS).eq("user_id", STUDENT).single()).data).toEqual(answers);
  });

  it("their counsellor sees the answers; other staff, students and parents see nothing", async () => {
    expect((await counsellor.from("student_profiles").select(FIELDS).eq("user_id", STUDENT).single()).data?.family_income_band).toBe("prefer_not_to_say");
    for (const c of [otherCounsellor, otherStudent, parent]) expect((await c.from("student_profiles").select(FIELDS).eq("user_id", STUDENT)).data ?? []).toEqual([]);
    expect((await otherStudent.from("student_profiles").update({ family_income_band: "under_10k" }).eq("user_id", STUDENT).select("user_id")).data ?? []).toEqual([]);
  });

  it("values outside the vocabulary are refused by the database", async () => {
    expect((await student.from("student_profiles").update({ family_income_band: "rich" }).eq("user_id", STUDENT)).error?.code).toBe("23514");
    expect((await student.from("student_profiles").update({ prestige_priority: "extreme" }).eq("user_id", STUDENT)).error?.code).toBe("23514");
    expect((await student.from("student_profiles").update({ citizenships: ["India", ""] }).eq("user_id", STUDENT)).error?.code).toBe("23514");
  });

  it("reference tables are readable by every signed-in role", async () => {
    for (const c of [student, counsellor, parent]) {
      expect((await c.from("scholarships").select("id, destination_countries").limit(1)).error).toBeNull();
      expect((await c.from("university_aid_policy").select("university_id").limit(1)).error).toBeNull();
      expect((await c.from("university_profiles").select("university_id, entrance_exams").limit(1)).error).toBeNull();
    }
  });

  it("only the service role writes reference data", async () => {
    const { data: uni } = await student.from("universities").select("id").limit(1).single();
    const row = { university_id: uni!.id, provider: "S17B-IT", name: "S17B-IT fake award", kind: "need", source_url: "https://example.org", evidence: "none", checked_on: "2026-12-17" };
    for (const c of [student, counsellor]) {
      expect((await c.from("scholarships").insert(row)).error).not.toBeNull();
      expect((await c.from("university_aid_policy").insert({ university_id: uni!.id, checked_on: "2026-12-17" })).error).not.toBeNull();
      expect((await c.from("university_aid_policy").update({ need_blind_international: true }).eq("university_id", uni!.id).select("university_id")).data ?? []).toEqual([]);
      expect((await c.from("university_profiles").update({ entrance_exams: [] }).eq("university_id", uni!.id).select("university_id")).data ?? []).toEqual([]);
    }
  });

  it("signed-out visitors read nothing", async () => {
    const anon = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    const sch = await anon.from("scholarships").select("id").limit(1);
    expect(sch.error !== null || (sch.data ?? []).length === 0).toBe(true);
    const aid = await anon.from("university_aid_policy").select("university_id").limit(1);
    expect(aid.error !== null || (aid.data ?? []).length === 0).toBe(true);
  });
});
