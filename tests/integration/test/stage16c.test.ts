import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Stage 16 Agent C: roadmap templates, one roadmap to many students, students
// asking for a roadmap. Real signed-in users (packages/db/tests/seed_stage16c_fixtures.sql).
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const AMARA = "16c00000-0000-0000-0000-000000000011";
const BILAL = "16c00000-0000-0000-0000-000000000012";
const CHEN = "16c00000-0000-0000-0000-000000000013";
const DEV = "16c00000-0000-0000-0000-000000000014";
const ASHA = "16c00000-0000-0000-0000-000000000015";
const MARK = "S16C-INT";
async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;
const content = { milestones: [
  { title: `${MARK} Getting started`, tasks: [{ title: "Book a first meeting with your counsellor", category: "other", offset_days: 7, description: null }, { title: `${MARK} List three subjects you enjoy`, category: "academic", offset_days: null, description: "Any three" }] },
  { title: `${MARK} Testing`, tasks: [{ title: `${MARK} Register for the SAT`, category: "testing", offset_days: 30, description: null }] },
] };

suite("Stage 16 C: roadmap templates and requests", () => {
  let c1: SupabaseClient, c2: SupabaseClient, head: SupabaseClient, amara: SupabaseClient, asha: SupabaseClient;
  let templateId = "";
  const cleanup = async () => {
    for (const [c, ids] of [[c1, [AMARA, BILAL, CHEN, ASHA]], [c2, [DEV]]] as const) {
      await c?.from("tasks").delete().in("student_id", [...ids]).not("assignment_id", "is", null);
      await c?.from("roadmap_milestones").delete().in("student_id", [...ids]).like("title", `${MARK}%`);
      await c?.from("tasks").delete().in("student_id", [...ids]).like("plan_key", "draft:%");
    }
    await c1?.from("roadmap_drafts").update({ status: "discarded" }).eq("student_id", ASHA).eq("status", "draft");
    await c1?.from("roadmap_requests").update({ status: "declined" }).eq("student_id", ASHA).eq("status", "waiting");
    await head?.from("roadmap_templates").update({ archived_at: new Date().toISOString() }).like("title", `${MARK}%`).is("archived_at", null);
  };
  beforeAll(async () => {
    [c1, c2, head, amara, asha] = (await Promise.all(["s16c-counsellor", "s16c-counsellor2", "rls-head", "s16c-amara", "s16c-asha"].map(as))) as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    await cleanup();
  });
  afterAll(cleanup);

  it("templates: any counsellor reads them, only the author or the head changes them, students see none", async () => {
    const made = await c1.from("roadmap_templates").insert({ title: `${MARK} Starter`, content, created_by: "16c00000-0000-0000-0000-000000000001" }).select("id").single();
    expect(made.error).toBeNull(); templateId = made.data!.id;
    expect((await c2.from("roadmap_templates").select("id").eq("id", templateId)).data).toHaveLength(1);
    expect((await c2.from("roadmap_templates").update({ title: `${MARK} hijacked` }).eq("id", templateId).select("id")).data).toEqual([]);
    expect((await head.from("roadmap_templates").update({ description: "Head edit" }).eq("id", templateId).select("id")).data).toHaveLength(1);
    expect((await amara.from("roadmap_templates").select("id")).data).toEqual([]);
    expect((await amara.from("roadmap_templates").insert({ title: `${MARK} student`, content, created_by: AMARA })).error).not.toBeNull();
    expect((await c1.from("roadmap_templates").insert({ title: `${MARK} as someone else`, content, created_by: "16c00000-0000-0000-0000-000000000002" })).error).not.toBeNull();
    expect((await c1.from("roadmap_templates").insert({ title: `${MARK} bad`, content: { milestones: "x" }, created_by: "16c00000-0000-0000-0000-000000000001" })).error).not.toBeNull();
  });

  it("assigning to 3 students creates 3 separate copies, not started, linked to the template and the batch", async () => {
    const { data, error } = await c1.rpc("assign_roadmap_template", { p_template: templateId, p_students: [AMARA, BILAL, CHEN], p_start: "2027-01-01" });
    expect(error).toBeNull(); expect(data).toMatchObject({ students: 3, tasks: 9 });
    const { data: tasks } = await c1.from("tasks").select("id, student_id, milestone_id, status, due_date, template_id, assignment_id, title").eq("assignment_id", data.assignment_id);
    expect(tasks).toHaveLength(9);
    expect(new Set(tasks!.map((t) => t.id)).size).toBe(9);
    for (const s of [AMARA, BILAL, CHEN]) expect(tasks!.filter((t) => t.student_id === s)).toHaveLength(3);
    expect(tasks!.every((t) => t.status === "not_started" && t.template_id === templateId)).toBe(true);
    expect(new Set(tasks!.filter((t) => t.title.endsWith("SAT")).map((t) => t.due_date))).toEqual(new Set(["2027-01-31"]));
    expect(tasks!.filter((t) => t.title.includes("subjects")).every((t) => t.due_date === null)).toBe(true);
    // Separate milestones per student: editing one copy leaves the others alone.
    const { data: ms } = await c1.from("roadmap_milestones").select("id, student_id").eq("assignment_id", data.assignment_id);
    expect(ms).toHaveLength(6); expect(new Set(ms!.map((m) => m.student_id)).size).toBe(3);
    const one = tasks!.find((t) => t.student_id === AMARA && t.title.endsWith("SAT"))!;
    await c1.from("tasks").update({ title: `${MARK} Register for the SAT (edited)` }).eq("id", one.id);
    expect((await c1.from("tasks").select("title").eq("assignment_id", data.assignment_id).like("title", "%(edited)")).data).toHaveLength(1);
    // Each student sees only their own copy.
    expect(new Set(((await amara.from("tasks").select("student_id").eq("assignment_id", data.assignment_id)).data ?? []).map((t) => t.student_id))).toEqual(new Set([AMARA]));
  });

  it("a counsellor can't assign outside their caseload (RLS), and nothing is half-written", async () => {
    const before = (await c1.from("roadmap_assignments").select("id", { count: "exact", head: true })).count;
    const { error } = await c1.rpc("assign_roadmap_template", { p_template: templateId, p_students: [AMARA, DEV] });
    expect(error?.message).toMatch(/caseload/);
    expect((await c1.from("roadmap_assignments").select("id", { count: "exact", head: true })).count).toBe(before);
    expect((await c1.from("tasks").insert({ student_id: DEV, title: `${MARK} sneaky`, status: "not_started" })).error).not.toBeNull();
    expect((await c1.from("roadmap_milestones").insert({ student_id: DEV, title: `${MARK} sneaky` })).error).not.toBeNull();
    expect((await amara.rpc("assign_roadmap_template", { p_template: templateId, p_students: [AMARA] })).error).not.toBeNull();
    // The head may assign to anyone.
    const h = await head.rpc("assign_roadmap_template", { p_template: templateId, p_students: [DEV] });
    expect(h.error).toBeNull();
    expect((await c2.from("tasks").select("id").eq("assignment_id", h.data.assignment_id)).data).toHaveLength(3);
    expect((await c1.from("roadmap_assignments").select("id").eq("id", h.data.assignment_id)).data).toEqual([]); // the head's batch isn't c1's
  });

  it("undo within 24 hours removes the copies but keeps a task the student has started", async () => {
    const { data } = await c1.rpc("assign_roadmap_template", { p_template: templateId, p_students: [AMARA, BILAL, CHEN], p_skip: { [BILAL]: ["1:1"] } });
    expect(data.tasks).toBe(8); // Bilal already has "Book a first meeting…" and it was left out
    const { data: mine } = await amara.from("tasks").select("id, title").eq("assignment_id", data.assignment_id);
    const started = mine!.find((t) => t.title.endsWith("SAT"))!;
    expect((await amara.from("tasks").update({ status: "pending_review", pending_review_at: new Date().toISOString() }).eq("id", started.id).select("id")).data).toHaveLength(1);
    // A student can't move their task out of the batch to dodge (or join) an undo.
    expect((await amara.from("tasks").update({ assignment_id: null }).eq("id", started.id)).error?.message).toMatch(/staff/);
    // Nobody can stretch the 24-hour window.
    expect((await c1.from("roadmap_assignments").update({ assigned_at: new Date(Date.now() + 864e5).toISOString() }).eq("id", data.assignment_id)).error).not.toBeNull();
    const u = await c1.rpc("undo_roadmap_assignment", { p_assignment: data.assignment_id });
    expect(u.error).toBeNull();
    expect(u.data.removed).toBe(7);
    expect(u.data.kept).toEqual([{ task_id: started.id, student_id: AMARA, title: started.title, status: "pending_review" }]);
    expect((await c1.from("tasks").select("id").eq("assignment_id", data.assignment_id)).data).toEqual([{ id: started.id }]);
    // Milestones this batch made are gone unless they still hold a kept task (a same-named milestone the student already had was reused, not made).
    const { data: kept } = await c1.from("tasks").select("milestone_id").eq("id", started.id).single();
    expect((await c1.from("roadmap_milestones").select("id").eq("id", kept!.milestone_id)).data).toHaveLength(1);
    expect(((await c1.from("roadmap_milestones").select("student_id").eq("assignment_id", data.assignment_id)).data ?? []).every((m) => m.student_id === AMARA)).toBe(true);
    expect((await c1.from("roadmap_milestones").select("id").in("student_id", [BILAL, CHEN]).eq("assignment_id", data.assignment_id)).data).toEqual([]);
    expect((await c1.rpc("undo_roadmap_assignment", { p_assignment: data.assignment_id })).error?.message).toMatch(/already undone/);
    expect((await c2.rpc("undo_roadmap_assignment", { p_assignment: data.assignment_id })).error).not.toBeNull();
  });

  it("a student's request reaches nothing until a counsellor approves, and only staff can decide it", async () => {
    const r = await asha.from("roadmap_requests").insert({ student_id: ASHA, goal: `${MARK} a summer plan for economics` }).select("id").single();
    expect(r.error).toBeNull();
    expect((await asha.from("roadmap_requests").insert({ student_id: ASHA, goal: `${MARK} another` })).error?.code).toBe("23505");
    expect((await asha.from("roadmap_requests").insert({ student_id: AMARA, goal: `${MARK} for someone else` })).error).not.toBeNull();
    expect((await c1.from("roadmap_requests").insert({ student_id: ASHA, goal: `${MARK} counsellor` })).error).not.toBeNull();
    // The student can't approve, can't write a draft, can't write tasks.
    expect((await asha.from("roadmap_requests").update({ status: "approved" }).eq("id", r.data!.id).select("id")).data ?? []).toEqual([]);
    expect((await asha.from("roadmap_drafts").insert({ student_id: ASHA, request: "x", draft: {}, created_by: ASHA, request_id: r.data!.id })).error).not.toBeNull();
    expect((await asha.from("tasks").insert({ student_id: ASHA, title: `${MARK} self-approved`, status: "not_started" })).error).not.toBeNull();
    expect((await asha.from("tasks").select("id")).data).toEqual([]);
    // Other counsellors don't see it; the student's counsellor and the head do.
    expect((await c2.from("roadmap_requests").select("id").eq("id", r.data!.id)).data).toEqual([]);
    expect((await c1.from("roadmap_requests").select("id").eq("id", r.data!.id)).data).toHaveLength(1);
    expect((await head.from("roadmap_requests").select("id").eq("id", r.data!.id)).data).toHaveLength(1);
    // The counsellor's draft is staff-only.
    const d = await c1.from("roadmap_drafts").insert({ student_id: ASHA, request: `${MARK} a summer plan for economics`, draft: { milestones: [] }, created_by: "16c00000-0000-0000-0000-000000000001", request_id: r.data!.id }).select("id").single();
    expect(d.error).toBeNull();
    expect((await asha.from("roadmap_drafts").select("id")).data).toEqual([]);
    expect((await c1.from("roadmap_requests").update({ goal: "rewritten" }).eq("id", r.data!.id)).error).not.toBeNull();
    expect((await c1.from("roadmap_requests").update({ draft_id: d.data!.id }).eq("id", r.data!.id).select("id")).data).toHaveLength(1);
    expect((await asha.from("roadmap_requests").select("status").eq("id", r.data!.id).single()).data).toEqual({ status: "waiting" });
  });
});
