import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

// Stage 16 Agent D: Ask Epicenter. Real signed-in users against the dev project
// (packages/db/tests/seed_stage16d_fixtures.sql). Nothing here can delete chat rows
// (no delete policy), so each run adds a few; s16d-limit ends every day at the limit.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const S1 = "16d00000-0000-0000-0000-000000000001";
const S2 = "16d00000-0000-0000-0000-000000000002";
const LIMIT = "16d00000-0000-0000-0000-000000000005";
async function as(name: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${name}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${name}: ${error.message}`);
  return c;
}
const suite = URL && KEY ? describe : describe.skip;

async function conversation(db: SupabaseClient, student: string, title: string): Promise<string> {
  const { data, error } = await db.from("chat_conversations").insert({ student_id: student, title }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

suite("Stage 16 D: Ask Epicenter", () => {
  let s1: SupabaseClient, s2: SupabaseClient, c1: SupabaseClient, c2: SupabaseClient, head: SupabaseClient, lim: SupabaseClient;
  let plain: string, flagged: string;
  beforeAll(async () => {
    [s1, s2, c1, c2, head, lim] = (await Promise.all(["s16d-student1", "s16d-student2", "s16d-counsellor1", "s16d-counsellor2", "rls-head", "s16d-limit"].map(as))) as SupabaseClient[] as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    plain = await conversation(s1, S1, "S16D plain chat");
    expect((await s1.from("chat_messages").insert({ conversation_id: plain, student_id: S1, role: "student", kind: "question", content: "What are my deadlines?" })).error).toBeNull();
    flagged = await conversation(s1, S1, "S16D safety chat");
    expect((await s1.from("chat_messages").insert({ conversation_id: flagged, student_id: S1, role: "student", kind: "safety", safety_level: "concern", content: "I feel so overwhelmed" })).error).toBeNull();
  });

  it("the student reads their own conversations; another student reads none of them", async () => {
    expect((await s1.from("chat_conversations").select("id").in("id", [plain, flagged])).data).toHaveLength(2);
    expect((await s2.from("chat_conversations").select("id").in("id", [plain, flagged])).data).toEqual([]);
    expect((await s2.from("chat_messages").select("id").eq("student_id", S1)).data).toEqual([]);
  });

  it("the records the assistant reads are RLS-scoped: no private note, no other student's data", async () => {
    // These are the queries lib/ask/data.ts makes, through the student's own client.
    const notes = (await s1.from("notes").select("final_text, visibility").eq("student_id", S1)).data ?? [];
    expect(notes.map((n) => n.visibility)).not.toContain("private");
    expect(JSON.stringify(notes)).not.toContain("PRIVATE-16D");
    expect((await s1.from("notes").select("id").eq("id", "16d00000-0000-0000-0000-0000000000a2")).data).toEqual([]);
    expect((await s1.from("notes").select("id").eq("student_id", S2)).data).toEqual([]);
    expect((await s1.from("shortlist_entries").select("university_name").eq("student_id", S2)).data).toEqual([]);
    expect((await s1.from("student_grades").select("grade").eq("student_id", S2)).data).toEqual([]);
    expect((await s1.from("student_profiles").select("user_id").eq("user_id", S2)).data).toEqual([]);
  });

  it("a safety message flags the conversation; the counsellor sees that one only, never an unflagged chat", async () => {
    const own = (await s1.from("chat_conversations").select("id, flagged, flag_level").in("id", [plain, flagged])).data!;
    expect(own.find((c) => c.id === flagged)).toMatchObject({ flagged: true, flag_level: "concern" });
    expect(own.find((c) => c.id === plain)).toMatchObject({ flagged: false });

    const seen = (await c1.from("chat_conversations").select("id").in("id", [plain, flagged])).data!.map((c) => c.id);
    expect(seen).toEqual([flagged]);
    expect((await c1.from("chat_messages").select("content").eq("conversation_id", flagged)).data!.map((m) => m.content)).toContain("I feel so overwhelmed");
    expect((await c1.from("chat_messages").select("id").eq("conversation_id", plain)).data).toEqual([]);
    // Another counsellor's caseload: nothing. The head: the flagged one.
    expect((await c2.from("chat_conversations").select("id").in("id", [plain, flagged])).data).toEqual([]);
    expect((await head.from("chat_conversations").select("id").in("id", [plain, flagged])).data!.map((c) => c.id)).toEqual([flagged]);
  });

  it("an urgent message raises the flag level, and nobody can unflag, edit or delete", async () => {
    await s1.from("chat_messages").insert({ conversation_id: flagged, student_id: S1, role: "student", kind: "safety", safety_level: "urgent", content: "I don't want to be alive" });
    expect((await s1.from("chat_conversations").select("flag_level").eq("id", flagged).single()).data!.flag_level).toBe("urgent");
    await s1.from("chat_conversations").update({ flagged: false }).eq("id", flagged);
    await c1.from("chat_conversations").update({ flagged: false }).eq("id", flagged);
    await s1.from("chat_conversations").delete().eq("id", flagged);
    await s1.from("chat_messages").delete().eq("conversation_id", flagged);
    expect((await c1.from("chat_conversations").select("flagged").eq("id", flagged).single()).data!.flagged).toBe(true);
    expect((await c1.from("chat_messages").select("id").eq("conversation_id", flagged)).data!.length).toBeGreaterThanOrEqual(2);
  });

  it("the counsellor is notified once when a chat is flagged, again if it turns urgent, and the notification carries no message text", async () => {
    const count = async () => (await c1.from("notifications").select("id, body, cta_href").eq("type", "chat_safety").eq("cta_href", `/counsellor/students/${S1}`)).data ?? [];
    const before = (await count()).length;
    const id = await conversation(s1, S1, "S16D notify chat");
    const say = (kind: string, content: string, level: string | null = null) => s1.from("chat_messages").insert({ conversation_id: id, student_id: S1, role: "student", kind, safety_level: level, content });
    await say("question", "What are my deadlines?");
    expect((await count()).length).toBe(before);
    await say("safety", "I'm so stressed S16D-SECRET", "concern");
    await say("safety", "still so stressed", "concern");
    expect((await count()).length).toBe(before + 1);
    await say("safety", "I want to die", "urgent");
    const after = await count();
    expect(after.length).toBe(before + 2);
    expect(JSON.stringify(after)).not.toContain("S16D-SECRET");
    // The other counsellor hears nothing.
    expect((await c2.from("notifications").select("id").eq("type", "chat_safety").eq("cta_href", `/counsellor/students/${S1}`)).data).toEqual([]);
  });

  it("writes: only the student, only into their own conversation, never pre-flagged, never as a counsellor", async () => {
    expect((await s1.from("chat_conversations").insert({ student_id: S1, title: "x", flagged: true })).error).not.toBeNull();
    expect((await s2.from("chat_conversations").insert({ student_id: S1, title: "x" })).error).not.toBeNull();
    expect((await s2.from("chat_messages").insert({ conversation_id: plain, student_id: S2, role: "student", kind: "question", content: "hi" })).error).not.toBeNull();
    expect((await c1.from("chat_conversations").insert({ student_id: "16d00000-0000-0000-0000-000000000003", title: "x" })).error).not.toBeNull();
    expect((await s1.from("chat_messages").insert({ conversation_id: plain, student_id: S1, role: "student", kind: "answer", content: "x" })).error).not.toBeNull();
  });

  it("the daily limit is enforced in the database, and a safety message is never refused", async () => {
    const id = await conversation(lim, LIMIT, "S16D limit");
    let refusedAt = -1;
    for (let i = 0; i < 31; i++) {
      const { error } = await lim.from("chat_messages").insert({ conversation_id: id, student_id: LIMIT, role: "student", kind: "question", content: `q${i}` });
      if (error) { expect(error.message).toContain("CHAT_DAILY_LIMIT"); refusedAt = i; break; }
    }
    expect(refusedAt).toBeGreaterThanOrEqual(0);
    expect((await lim.rpc("chat_requests_left")).data).toBe(0);
    const { error } = await lim.from("chat_messages").insert({ conversation_id: id, student_id: LIMIT, role: "student", kind: "safety", safety_level: "concern", content: "I'm not okay" });
    expect(error).toBeNull();
    // Another student's allowance is their own.
    expect((await s2.rpc("chat_requests_left")).data).toBeGreaterThan(0);
  });
});
