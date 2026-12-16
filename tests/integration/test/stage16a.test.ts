import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

// Stage 16 Agent A: student documents, family releases and transcript drafts,
// as real signed-in users (packages/db/tests/seed_stage16a_fixtures.sql).
// Rows can't be deleted by any signed-in user (version history is permanent),
// so every run makes its own uniquely titled documents and asserts on those.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const S1 = "16a00000-0000-0000-0000-000000000001";
const S2 = "16a00000-0000-0000-0000-000000000002";
const BUCKET = "student-documents";
const PDF = new TextEncoder().encode("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n");

async function as(email: string): Promise<SupabaseClient> {
  const c = createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${email}@epicenter-test.dev`, password: "Test-Passw0rd!" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}

/** Upload a file and record it the way the app does: object, document, version. */
async function addDocument(db: SupabaseClient, studentId: string, category: string, title: string) {
  const id = randomUUID();
  const path = `${studentId}/${id}/${randomUUID()}.pdf`;
  const up = await db.storage.from(BUCKET).upload(path, PDF, { contentType: "application/pdf" });
  if (up.error) throw new Error(`upload: ${up.error.message}`);
  const doc = await db.from("student_documents").insert({ id, student_id: studentId, category, title }).select("id, confidential").single();
  if (doc.error) throw new Error(`document: ${doc.error.message}`);
  const v = await db.from("student_document_versions").insert({ document_id: id, storage_path: path, mime_type: "application/pdf", size_bytes: PDF.byteLength, original_name: `${title}.pdf` }).select("version").single();
  if (v.error) throw new Error(`version: ${v.error.message}`);
  return { id, path, confidential: doc.data.confidential as boolean };
}

const suite = URL && KEY ? describe : describe.skip;

suite("Stage 16 A: documents and transcripts", () => {
  let s1: SupabaseClient, s2: SupabaseClient, cA: SupabaseClient, c2: SupabaseClient, head: SupabaseClient, parent: SupabaseClient;
  let transcript: { id: string; path: string }, certificate: { id: string; path: string }, letter: { id: string; path: string; confidential: boolean }, ownLetter: { id: string; path: string };
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    [s1, s2, cA, c2, head, parent] = (await Promise.all(["s16a-student1", "s16a-student2", "s16a-counsellor", "rls-counsellor2", "rls-head", "s16a-parent"].map(as))) as [SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient, SupabaseClient];
    transcript = await addDocument(s1, S1, "transcripts", `T ${tag}`);
    certificate = await addDocument(s1, S1, "certificates", `C ${tag}`);
    ownLetter = await addDocument(s1, S1, "recommendations", `Own letter ${tag}`);
    letter = await addDocument(cA, S1, "recommendations", `Letter ${tag}`);
    await cA.from("student_document_releases").delete().eq("student_id", S1);
    const rel = await cA.from("student_document_releases").insert({ student_id: S1, category: "transcripts" });
    if (rel.error) throw new Error(rel.error.message);
  });

  it("the student sees their own documents but never a letter staff uploaded", async () => {
    expect(letter.confidential).toBe(true);
    const { data } = await s1.from("student_documents").select("id").in("id", [transcript.id, certificate.id, ownLetter.id, letter.id]);
    expect(new Set(data?.map((d) => d.id))).toEqual(new Set([transcript.id, certificate.id, ownLetter.id]));
    expect((await s1.storage.from(BUCKET).download(letter.path)).error).not.toBeNull();
    expect((await s1.from("student_document_versions").select("id").eq("document_id", letter.id)).data).toEqual([]);
  });

  it("a student can't read another student's documents, versions or files", async () => {
    expect((await s2.from("student_documents").select("id").eq("student_id", S1)).data).toEqual([]);
    expect((await s2.from("student_document_versions").select("id").eq("document_id", transcript.id)).data).toEqual([]);
    expect((await s2.storage.from(BUCKET).download(transcript.path)).error).not.toBeNull();
    expect((await s2.storage.from(BUCKET).createSignedUrl(transcript.path, 60)).error).not.toBeNull();
  });

  it("a student can't write into another student's documents or folder", async () => {
    expect((await s2.from("student_documents").insert({ student_id: S1, category: "other", title: "Not mine" })).error).not.toBeNull();
    expect((await s2.storage.from(BUCKET).upload(`${S1}/${randomUUID()}/${randomUUID()}.pdf`, PDF, { contentType: "application/pdf" })).error).not.toBeNull();
    expect((await s2.from("student_document_versions").insert({ document_id: transcript.id, storage_path: `${S1}/${transcript.id}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 10 })).error).not.toBeNull();
  });

  it("the student's counsellor and the head see everything, letters included; another caseload's counsellor sees nothing", async () => {
    const ids = [transcript.id, certificate.id, ownLetter.id, letter.id];
    expect((await cA.from("student_documents").select("id").in("id", ids)).data).toHaveLength(4);
    expect((await head.from("student_documents").select("id").in("id", ids)).data).toHaveLength(4);
    expect((await cA.storage.from(BUCKET).download(letter.path)).error).toBeNull();
    expect((await c2.from("student_documents").select("id").eq("student_id", S1)).data).toEqual([]);
    expect((await c2.storage.from(BUCKET).download(transcript.path)).error).not.toBeNull();
    expect((await c2.from("student_document_releases").insert({ student_id: S1, category: "other" })).error).not.toBeNull();
  });

  it("a parent sees only released categories, never letters, and can't release or upload", async () => {
    const { data } = await parent.from("student_documents").select("id, category").eq("student_id", S1);
    const cats = new Set(data?.map((d) => d.category));
    expect(cats).toEqual(new Set(["transcripts"]));
    expect(data?.some((d) => d.id === transcript.id)).toBe(true);
    expect((await parent.storage.from(BUCKET).download(transcript.path)).error).toBeNull();
    expect((await parent.storage.from(BUCKET).download(certificate.path)).error).not.toBeNull();
    expect((await parent.storage.from(BUCKET).download(ownLetter.path)).error).not.toBeNull();
    expect((await parent.from("student_document_releases").insert({ student_id: S1, category: "certificates" })).error).not.toBeNull();
    expect((await parent.from("student_document_versions").insert({ document_id: transcript.id, storage_path: `${S1}/${transcript.id}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 10 })).error).not.toBeNull();
    expect((await parent.storage.from(BUCKET).upload(`${S1}/${randomUUID()}/${randomUUID()}.pdf`, PDF, { contentType: "application/pdf" })).error).not.toBeNull();
  });

  it("letters can never be released to the family, and withdrawing a release hides the category again", async () => {
    expect((await cA.from("student_document_releases").insert({ student_id: S1, category: "recommendations" })).error).not.toBeNull();
    await cA.from("student_document_releases").delete().eq("student_id", S1).eq("category", "transcripts");
    expect((await parent.from("student_documents").select("id").eq("student_id", S1)).data).toEqual([]);
    // Storage keeps a short per-session cache of a recent successful read, so a
    // withdrawal is checked with a new session (docs/stage16/AGENT_A.md, limits).
    const fresh = await as("s16a-parent");
    expect((await fresh.storage.from(BUCKET).download(transcript.path)).error).not.toBeNull();
    await cA.from("student_document_releases").insert({ student_id: S1, category: "transcripts" });
  });

  it("replacing keeps every version; category, owner and version number can't be forged", async () => {
    const path = `${S1}/${transcript.id}/${randomUUID()}.pdf`;
    expect((await s1.storage.from(BUCKET).upload(path, PDF, { contentType: "application/pdf" })).error).toBeNull();
    const v = await s1.from("student_document_versions").insert({ document_id: transcript.id, storage_path: path, mime_type: "application/pdf", size_bytes: PDF.byteLength, version: 99 }).select("version").single();
    expect(v.data?.version).toBe(2);
    const doc = await s1.from("student_documents").select("current_version").eq("id", transcript.id).single();
    expect(doc.data?.current_version).toBe(2);
    expect((await s1.from("student_document_versions").select("version").eq("document_id", transcript.id)).data).toHaveLength(2);
    expect((await s1.from("student_documents").update({ category: "other" }).eq("id", transcript.id)).error).not.toBeNull();
    expect((await s1.from("student_documents").update({ current_version: 1 }).eq("id", transcript.id)).error).not.toBeNull();
    expect((await s1.from("student_documents").update({ title: `T ${tag} renamed` }).eq("id", transcript.id)).error).toBeNull();
    // A version must be stored under its own student and document.
    expect((await s1.from("student_document_versions").insert({ document_id: transcript.id, storage_path: `${S1}/${certificate.id}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 10 })).error).not.toBeNull();
    // Only the four allowed types, at most 15 MB.
    expect((await s1.from("student_document_versions").insert({ document_id: transcript.id, storage_path: `${S1}/${transcript.id}/${randomUUID()}.exe`, mime_type: "application/x-msdownload", size_bytes: 10 })).error).not.toBeNull();
    expect((await s1.from("student_document_versions").insert({ document_id: transcript.id, storage_path: `${S1}/${transcript.id}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 15 * 1024 * 1024 + 1 })).error).not.toBeNull();
  });

  it("an unrecorded upload is an orphan its uploader may remove; a recorded version can't be removed", async () => {
    const orphan = `${S1}/${randomUUID()}/${randomUUID()}.pdf`;
    await s1.storage.from(BUCKET).upload(orphan, PDF, { contentType: "application/pdf" });
    expect((await s1.storage.from(BUCKET).download(orphan)).error).toBeNull();
    expect((await cA.storage.from(BUCKET).download(orphan)).error).not.toBeNull();
    const del = await s1.storage.from(BUCKET).remove([orphan]);
    expect(del.data).toHaveLength(1);
    const keep = await s1.storage.from(BUCKET).remove([transcript.path]);
    expect(keep.data ?? []).toHaveLength(0);
    expect((await s1.storage.from(BUCKET).download(transcript.path)).error).toBeNull();
  });

  it("transcript drafts: only for transcripts, only by the student or their team; confirmed grades point back to the document", async () => {
    expect((await s1.from("student_transcript_drafts").insert({ document_id: certificate.id, version: 1, student_id: S1, method: "text", rows: [] })).error).not.toBeNull();
    expect((await s2.from("student_transcript_drafts").insert({ document_id: transcript.id, version: 1, student_id: S2, method: "text", rows: [] })).error).not.toBeNull();
    const d = await s1.from("student_transcript_drafts").insert({ document_id: transcript.id, version: 1, student_id: S2, method: "text", rows: [{ subject: "Physics", level: "HL", grade: "7", term: "Term 2" }] }).select("id, student_id, status").single();
    expect(d.error).toBeNull();
    expect(d.data?.student_id).toBe(S1); // the trigger takes the student from the document
    expect((await s2.from("student_transcript_drafts").select("id").eq("id", d.data!.id)).data).toEqual([]);
    expect((await parent.from("student_transcript_drafts").select("id").eq("id", d.data!.id)).data).toEqual([]);
    const g = await s1.from("student_grades").insert({ student_id: S1, subject: `S16A ${tag}`, level: "HL", term: "Term 2", grade: "7", source: "transcript", source_document_id: transcript.id }).select("id").single();
    expect(g.error).toBeNull();
    expect((await s1.from("student_transcript_drafts").update({ status: "confirmed", confirmed_by: S1 }).eq("id", d.data!.id)).error).toBeNull();
    expect((await s1.from("student_transcript_drafts").update({ rows: [] }).eq("id", d.data!.id)).error).not.toBeNull();
    await s1.from("student_grades").delete().eq("id", g.data!.id);
  });

  it("an LMS grade still can't be written by anyone signed in", async () => {
    expect((await s1.from("student_grades").insert({ student_id: S1, subject: `LMS ${tag}`, grade: "7", source: "lms", source_document_id: transcript.id })).error).not.toBeNull();
    expect((await cA.from("student_grades").insert({ student_id: S1, subject: `LMS ${tag}`, grade: "7", source: "lms" })).error).not.toBeNull();
  });
});
