"use server";

import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { aiEnabled, extractTranscript, logAiAction } from "@epicenter/ai";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";
import { recordStudentEvent } from "@/lib/student-events";
import { checkUpload, cleanTitle, isCategory, RELEASABLE, type DocumentCategory } from "@/lib/documents";
import { BUCKET } from "@/lib/documents-load";
import { parseTranscriptLines, rowKey, sanitiseRows, splitLmsConflicts, type Conflict, type DraftRow } from "@/lib/transcript-parse";

// Stage 16 items 2 and 3. Every write runs through the signed-in user's own
// RLS-scoped client: the database decides who may upload, replace, release or
// save grades for a student. Files reach storage straight from the browser
// (functions cap request bodies far below 15 MB); registerUpload then reads the
// stored bytes and checks the real type before any version is recorded.

type R = { error?: string; ok?: boolean };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const refresh = (studentId: string) => {
  revalidatePath("/student/documents");
  revalidatePath(`/counsellor/students/${studentId}/documents`);
  revalidatePath("/parent/profile");
};

async function session() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { db, user: null, role: null };
  const { data } = await db.from("users").select("role").eq("id", user.id).maybeSingle();
  return { db, user, role: (data?.role as string | undefined) ?? null };
}

export interface UploadInput { studentId: string; documentId: string; isNew: boolean; category?: string; title?: string; path: string; name: string }

/** Record an uploaded file as a new document, or as a new version of one (replace). */
export async function registerUpload(input: UploadInput): Promise<R & { documentId?: string; version?: number }> {
  return once("registerUpload", [input], async () => {
    const { studentId, documentId, path, name } = input;
    if (!UUID.test(studentId) || !UUID.test(documentId)) return { error: "Something went wrong. Please try again." };
    const parts = path.split("/");
    if (parts.length !== 3 || parts[0] !== studentId || parts[1] !== documentId || !/^[0-9a-f-]{36}\.(pdf|jpg|png|docx)$/.test(parts[2]!)) return { error: "Something went wrong. Please try again." };
    const { db, user, role } = await session();
    if (!user) return { error: "Please sign in again." };
    if (role === "parent") return { error: "Parents can't upload documents." };
    if (input.isNew && !isCategory(input.category ?? "")) return { error: "Choose a category." };

    const discard = async () => { await db.storage.from(BUCKET).remove([path]); };
    const { data: blob, error: dl } = await db.storage.from(BUCKET).download(path);
    if (dl || !blob) return { error: "We couldn't find that upload. Please try again." };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const check = checkUpload(name, bytes.byteLength, bytes);
    if (!check.ok) { await discard(); return { error: check.error }; }
    if (parts[2]!.split(".")[1] !== check.ext) { await discard(); return { error: "That file's type doesn't match its name. Rename it and try again." }; }

    let category: DocumentCategory;
    if (input.isNew) {
      category = input.category as DocumentCategory;
      const { error } = await db.from("student_documents").insert({ id: documentId, student_id: studentId, category, title: cleanTitle(input.title ?? "", name) });
      if (error) { await discard(); return { error: "You can't add documents for this student." }; }
    } else {
      const { data: doc } = await db.from("student_documents").select("category").eq("id", documentId).eq("student_id", studentId).maybeSingle();
      if (!doc) { await discard(); return { error: "That document isn't available to you." }; }
      category = doc.category as DocumentCategory;
    }
    const { data: v, error: ve } = await db.from("student_document_versions")
      .insert({ document_id: documentId, storage_path: path, mime_type: check.mime, size_bytes: bytes.byteLength, original_name: name.slice(0, 200), uploaded_by: user.id })
      .select("version").single();
    if (ve || !v) {
      await discard();
      Sentry.captureException(new Error(ve?.message ?? "version insert returned nothing"), { tags: { feature: "student_documents" } });
      return { error: "We couldn't save that file. Please try again." };
    }
    // Staff who upload have seen their own file.
    if (role !== "student") await db.from("student_document_views").upsert({ document_id: documentId, user_id: user.id, seen_version: v.version, seen_at: new Date().toISOString() });
    await recordStudentEvent("document_uploaded", studentId, { document_id: documentId, category, version: v.version }, { db });
    refresh(studentId);
    return { ok: true, documentId, version: v.version as number };
  });
}

/** The counsellor (or head) has opened these documents: clear their "New" badge. */
export async function markDocumentsSeen(studentId: string, documentIds: string[]): Promise<R> {
  const ids = documentIds.filter((x) => UUID.test(x)).slice(0, 200);
  if (!ids.length) return { ok: true };
  const { db, user, role } = await session();
  if (!user || role === "student" || role === "parent") return { ok: true };
  const { data } = await db.from("student_documents").select("id, current_version").eq("student_id", studentId).in("id", ids);
  const rows = ((data ?? []) as { id: string; current_version: number }[]).map((d) => ({ document_id: d.id, user_id: user.id, seen_version: d.current_version, seen_at: new Date().toISOString() }));
  if (rows.length) await db.from("student_document_views").upsert(rows);
  revalidatePath(`/counsellor/students/${studentId}/documents`);
  return { ok: true };
}

/** Release (or withdraw) one category of a student's documents to their family. */
export async function setFamilyRelease(studentId: string, category: string, on: boolean): Promise<R> {
  if (!RELEASABLE.includes(category as DocumentCategory)) return { error: "Recommendation letters are never shared with the family." };
  const { db, user } = await session();
  if (!user) return { error: "Please sign in again." };
  const { error, data } = on
    ? await db.from("student_document_releases").upsert({ student_id: studentId, category, released_by: user.id }, { onConflict: "student_id,category", ignoreDuplicates: true }).select("category")
    : await db.from("student_document_releases").delete().eq("student_id", studentId).eq("category", category).select("category");
  if (error) return { error: "Only this student's counsellor can change what the family sees." };
  if (on && !data) return { error: "Only this student's counsellor can change what the family sees." };
  refresh(studentId);
  return { ok: true };
}

export interface DraftResult extends R { draftId?: string; rows?: DraftRow[]; yearLabel?: string | null; method?: "text" | "ai" | "none"; note?: string }

const toBase64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

/**
 * "Read grades from this": rules first (PDF text), Gemini only for a scan and
 * only when the feature is switched on. The result is a draft; nothing is saved
 * to the student's grades until a person confirms it.
 */
export async function readGrades(documentId: string): Promise<DraftResult> {
  return once("readGrades", [documentId], async () => {
    if (!UUID.test(documentId)) return { error: "Something went wrong." };
    const { db, user, role } = await session();
    if (!user) return { error: "Please sign in again." };
    if (role === "parent") return { error: "Only the student or their counsellor can do this." };
    const { data: doc } = await db.from("student_documents").select("id, student_id, category, current_version, student_document_versions(version, storage_path, mime_type)").eq("id", documentId).maybeSingle();
    if (!doc) return { error: "That document isn't available to you." };
    if (doc.category !== "transcripts") return { error: "Grades can only be read from transcripts and report cards." };
    const current = (doc.student_document_versions as { version: number; storage_path: string; mime_type: string }[]).find((v) => v.version === doc.current_version);
    if (!current) return { error: "That document has no file yet." };

    let rows: DraftRow[] = [];
    let yearLabel: string | null = null;
    let method: "text" | "ai" | "none" = "none";
    let note: string | undefined;
    const { data: blob } = await db.storage.from(BUCKET).download(current.storage_path);
    if (!blob) return { error: "We couldn't open that file." };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (current.mime_type === "application/pdf") {
      try {
        const { pdfLines } = await import("@/lib/transcript-pdf");
        const parsed = parseTranscriptLines(await pdfLines(bytes));
        rows = parsed.rows;
        yearLabel = parsed.yearLabel;
        if (rows.length) method = "text";
      } catch (e) {
        Sentry.captureException(e, { tags: { feature: "transcript_extraction", step: "pdf_text" } });
      }
    }
    const scannable = current.mime_type === "application/pdf" || current.mime_type.startsWith("image/");
    if (!rows.length && scannable && aiEnabled("transcript_extraction")) {
      try {
        const out = await extractTranscript({ base64: toBase64(bytes), mimeType: current.mime_type });
        rows = sanitiseRows(out.rows);
        yearLabel = out.year;
        if (rows.length) method = "ai";
        await logAiAction(db, { feature: "transcript_extraction", studentId: doc.student_id, actorId: user.id, inputRef: `student_document:${documentId}:v${current.version}`, outputText: JSON.stringify(rows).slice(0, 4000) });
      } catch (e) {
        Sentry.captureException(e, { tags: { feature: "transcript_extraction", step: "gemini" } });
      }
    }
    if (!rows.length) note = current.mime_type === "application/pdf" || current.mime_type.startsWith("image/")
      ? "We couldn't find grades we could read in this file, so add them below by hand."
      : "Word documents can't be read automatically. Add the grades below by hand.";
    const { data: draft, error } = await db.from("student_transcript_drafts")
      .insert({ document_id: documentId, version: current.version, student_id: doc.student_id, method, rows, year_label: yearLabel })
      .select("id").single();
    if (error || !draft) return { error: "We couldn't start a draft. Please try again." };
    return { ok: true, draftId: draft.id as string, rows, yearLabel, method, note };
  });
}

export interface ConfirmResult extends R { saved?: number; conflicts?: Conflict[] }

/** Save a reviewed draft to student_grades. LMS grades are never overwritten. */
export async function confirmGrades(draftId: string, input: unknown, academicYearId: string): Promise<ConfirmResult> {
  return once("confirmGrades", [draftId, input, academicYearId], async () => {
    if (!UUID.test(draftId) || !UUID.test(academicYearId)) return { error: "Choose a school year." };
    const rows = sanitiseRows(input);
    if (!rows.length) return { error: "Add at least one subject and grade." };
    const { db, user } = await session();
    if (!user) return { error: "Please sign in again." };
    const { data: draft } = await db.from("student_transcript_drafts").select("id, document_id, student_id, method, rows, status").eq("id", draftId).maybeSingle();
    if (!draft || draft.status !== "draft") return { error: "This draft has already been saved or discarded." };
    const studentId = draft.student_id as string;
    const aiUsed = draft.method === "ai";

    const { data: existing } = await db.from("student_grades").select("id, subject, level, term, grade, source").eq("student_id", studentId).eq("academic_year_id", academicYearId);
    const all = (existing ?? []) as { id: string; subject: string; level: string | null; term: string; grade: string; source: string }[];
    const { write, conflicts } = splitLmsConflicts(rows, all.filter((g) => g.source === "lms"));
    const prior = new Map(all.filter((g) => g.source === "transcript").map((g) => [rowKey(g), g.id]));
    let saved = 0;
    for (const r of write) {
      const values = { grade: r.grade, source_document_id: draft.document_id, ai_used: aiUsed };
      const id = prior.get(rowKey(r));
      const { error } = id
        ? await db.from("student_grades").update(values).eq("id", id)
        : await db.from("student_grades").insert({ ...values, student_id: studentId, academic_year_id: academicYearId, subject: r.subject, level: r.level, term: r.term, source: "transcript" });
      if (error) return { error: saved ? `Saved ${saved} grades, then stopped: please try again.` : "You can't save grades for this student." };
      saved++;
    }
    const edited = JSON.stringify(sanitiseRows(draft.rows)) !== JSON.stringify(rows);
    await db.from("student_transcript_drafts").update({ rows, status: "confirmed", confirmed_by: user.id, confirmed_at: new Date().toISOString() }).eq("id", draftId);
    if (aiUsed) {
      await logAiAction(db, { feature: "transcript_extraction", studentId, actorId: user.id, inputRef: `student_transcript_draft:${draftId}`, reviewedBy: user.id, editedBeforeSave: edited }).catch((e) => Sentry.captureException(e));
    }
    if (saved) await recordStudentEvent("grades_imported", studentId, { document_id: draft.document_id, draft_id: draftId, academic_year_id: academicYearId, count: saved, lms_conflicts: conflicts.length, ai_used: aiUsed }, { db });
    refresh(studentId);
    return { ok: true, saved, conflicts };
  });
}

export async function discardDraft(draftId: string): Promise<R> {
  if (!UUID.test(draftId)) return { ok: true };
  const db = await createClient();
  await db.from("student_transcript_drafts").update({ status: "discarded" }).eq("id", draftId).eq("status", "draft");
  return { ok: true };
}
