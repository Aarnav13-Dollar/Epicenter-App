import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Stage 16 B: activities and confirmed work on the profile, as real signed-in
// users (packages/db/tests/seed_stage16b_fixtures.sql). RLS and the 0060 guards
// are what is under test here, not the UI.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const STUDENT = "16b00000-0000-0000-0000-000000000002";
const OTHER_STUDENT = "11111111-1111-1111-1111-111111111111"; // rls-student1, not on our caseload
async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;
const TAG = "S16B-IT";

suite("Stage 16 B: activities and confirmed work", () => {
  let student: SupabaseClient, counsellor: SupabaseClient, outsider: SupabaseClient;
  const cleanup = async () => {
    await counsellor?.from("tasks").delete().eq("student_id", STUDENT).like("title", `${TAG}%`);
    await counsellor?.from("student_activities").delete().eq("student_id", STUDENT).like("title", `${TAG}%`);
  };
  beforeAll(async () => {
    [student, counsellor, outsider] = await Promise.all(["s16b-student", "s16b-counsellor", "s16b-outsider"].map(as)) as [SupabaseClient, SupabaseClient, SupabaseClient];
    await cleanup();
  });
  afterAll(cleanup);

  const newTask = async (title: string) => {
    const { data, error } = await counsellor.from("tasks").insert({ student_id: STUDENT, title, category: "academic", assignee: "student", status: "not_started" }).select("id").single();
    if (error) throw new Error(error.message);
    return data!.id as string;
  };
  const tickAndConfirm = async (id: string) => {
    expect((await student.from("tasks").update({ status: "pending_review", pending_review_at: new Date().toISOString() }).eq("id", id)).error).toBeNull();
    const { data: { user } } = await counsellor.auth.getUser();
    expect((await counsellor.from("tasks").update({ status: "complete", confirmed_by: user!.id, confirmed_at: new Date().toISOString() }).eq("id", id)).error).toBeNull();
  };
  const entriesFor = async (taskId: string) => (await counsellor.from("student_activities").select("id, title, hidden_by_student").eq("source_task_id", taskId)).data ?? [];

  it("a student adds, edits and removes their own activity; the row lands in the current year", async () => {
    const { data, error } = await student.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Model UN`, kind: "competition", hours_per_week: 2, source: "student" }).select("id, academic_year_id").single();
    expect(error).toBeNull();
    const { data: cur } = await student.from("academic_years").select("id").eq("is_current", true).single();
    expect(data!.academic_year_id).toBe(cur!.id);
    expect((await student.from("student_activities").update({ role: "Head delegate" }).eq("id", data!.id).select("id")).data).toHaveLength(1);
    expect((await student.from("student_activities").delete().eq("id", data!.id).select("id")).data).toHaveLength(1);
  });

  it("a student can't write as the counsellor or from a task, nor for another student", async () => {
    expect((await student.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} fake`, source: "counsellor" })).error).not.toBeNull();
    expect((await student.from("student_activities").insert({ student_id: OTHER_STUDENT, title: `${TAG} theirs`, source: "student" })).error).not.toBeNull();
    expect((await outsider.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} outsider`, source: "counsellor" })).error).not.toBeNull();
    expect((await outsider.from("student_activities").select("id").eq("student_id", STUDENT)).data).toEqual([]);
  });

  it("nothing reaches the profile before the counsellor confirms; then exactly one entry", async () => {
    const id = await newTask(`${TAG} Write a paper on Economics`);
    const early = await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Write a paper on Economics`, kind: "research", source: "task", source_task_id: id });
    expect(early.error).not.toBeNull();
    await student.from("tasks").update({ status: "pending_review" }).eq("id", id);
    expect((await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} paper`, kind: "research", source: "task", source_task_id: id })).error).not.toBeNull();
    const { data: { user } } = await counsellor.auth.getUser();
    await counsellor.from("tasks").update({ status: "complete", confirmed_by: user!.id, confirmed_at: new Date().toISOString() }).eq("id", id);
    expect((await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Write a paper on Economics`, kind: "research", source: "task", source_task_id: id })).error).toBeNull();
    const twice = await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} again`, kind: "research", source: "task", source_task_id: id });
    expect(twice.error?.code).toBe("23505");
    expect(await entriesFor(id)).toHaveLength(1);
  });

  it("the student can hide a task entry but not edit or delete it; the counsellor edits it but can't hide it", async () => {
    const id = await newTask(`${TAG} Research project on trade`);
    await tickAndConfirm(id);
    const { data: row } = await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Research project on trade`, kind: "research", source: "task", source_task_id: id }).select("id").single();
    expect((await student.from("student_activities").update({ title: `${TAG} Better title` }).eq("id", row!.id)).error?.code).toBe("42501");
    expect((await student.from("student_activities").delete().eq("id", row!.id).select("id")).data).toEqual([]);
    expect((await student.from("student_activities").update({ hidden_by_student: true }).eq("id", row!.id)).error).toBeNull();
    expect((await counsellor.from("student_activities").update({ hidden_by_student: false }).eq("id", row!.id)).error?.code).toBe("42501");
    expect((await counsellor.from("student_activities").update({ title: `${TAG} Research project on trade policy`, organisation: "School" }).eq("id", row!.id)).error).toBeNull();
    expect((await counsellor.from("student_activities").update({ source: "student" }).eq("id", row!.id)).error).not.toBeNull();
    // Hidden entries never reach the family view.
    const fam = (await student.rpc("family_activities", { target: STUDENT })).data as { activity: string }[];
    expect(fam.map((a) => a.activity)).not.toContain(`${TAG} Research project on trade policy`);
    expect((await outsider.rpc("family_activities", { target: STUDENT })).data).toBeNull();
  });

  it("un-confirming (reopen) removes the entry, whoever moves the task", async () => {
    const id = await newTask(`${TAG} Independent research on cities`);
    await tickAndConfirm(id);
    await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Independent research on cities`, kind: "research", source: "task", source_task_id: id });
    expect(await entriesFor(id)).toHaveLength(1);
    // The student can't un-confirm their own work (0061): the update touches nothing.
    expect((await student.from("tasks").update({ status: "in_progress", confirmed_by: null }).eq("id", id).select("id")).data).toEqual([]);
    expect(await entriesFor(id)).toHaveLength(1);
    await counsellor.from("tasks").update({ status: "in_progress", confirmed_by: null, confirmed_at: null }).eq("id", id);
    expect(await entriesFor(id)).toHaveLength(0);
  });

  it("deleting the task removes the entry", async () => {
    const id = await newTask(`${TAG} Dissertation on housing`);
    await tickAndConfirm(id);
    await counsellor.from("student_activities").insert({ student_id: STUDENT, title: `${TAG} Dissertation on housing`, kind: "research", source: "task", source_task_id: id });
    await counsellor.from("tasks").delete().eq("id", id);
    expect(await entriesFor(id)).toHaveLength(0);
  });
});
