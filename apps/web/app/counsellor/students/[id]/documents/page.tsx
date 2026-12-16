import { EssayReviewPanel } from "@/components/counsellor/essay-review-panel";
import { DocumentListCard, type DocumentRow } from "@/components/counsellor/document-list-card";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { loadGrades, loadReleases, loadStudentDocuments, loadYears } from "@/lib/documents-load";
import { DocumentChecklist, DocumentsBoard } from "@/components/documents/documents-board";
import { GradesOnRecord } from "@/components/documents/grades-on-record";
import { UploadDocument } from "@/components/documents/upload-document";

const IMAGE_EXT = ["png", "jpg", "jpeg", "webp"];

function kindFor(ext: string | undefined): DocumentRow["kind"] {
  if (ext === "pdf") return "pdf";
  if (ext && IMAGE_EXT.includes(ext)) return "image";
  return "other";
}

// Documents tab: a real chronological, searchable list of the student's
// uploaded documents (public.documents, storage bucket "documents") with a
// glassmorphic viewer, most recent first. The Essay Feedback First Pass
// (§1.9) stays below it as a secondary section — not extended by this list.
export default async function StudentDocumentsTab({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const viewer = await getSessionUser();
  // Stage 16 item 2: the student's own Documents, read through RLS, with a
  // "New" badge per counsellor and a checklist of what is still missing.
  const [studentDocs, releases, years, grades] = await Promise.all([
    loadStudentDocuments(supabase, id, { viewerId: viewer?.id, trackSeen: true }),
    loadReleases(supabase, id),
    loadYears(supabase),
    loadGrades(supabase, id),
  ]);

  const { data: rows } = await supabase
    .from("documents")
    .select("id, storage_path, uploaded_at")
    .eq("owner_id", id)
    .order("uploaded_at", { ascending: false });

  const docs = (rows as { id: string; storage_path: string; uploaded_at: string }[]) ?? [];

  const signedByPath = new Map<string, string>();
  if (docs.length) {
    const { data: signed } = await supabase.storage
      .from("documents")
      .createSignedUrls(
        docs.map((d) => d.storage_path),
        3600,
      );
    for (const s of signed ?? []) {
      if (s.signedUrl && s.path) signedByPath.set(s.path, s.signedUrl);
    }
  }

  const documents: DocumentRow[] = docs.map((d) => {
    const filename = d.storage_path.split("/").pop() ?? d.storage_path;
    const ext = filename.includes(".") ? filename.split(".").pop()?.toLowerCase() : undefined;
    return {
      id: d.id,
      filename,
      uploadedAtLabel: new Date(d.uploaded_at).toLocaleDateString("en-GB", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      signedUrl: signedByPath.get(d.storage_path) ?? null,
      kind: kindFor(ext),
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="student-documents-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="student-documents-heading" className="text-xl font-bold text-ink">Student documents</h2>
            <p className="mt-0.5 text-sm text-ink-secondary">Uploaded by the student or the team. Tick &ldquo;Family can see&rdquo; to share a kind of document with the family.</p>
          </div>
          <UploadDocument studentId={id} mode={{ kind: "new" }} staff />
        </div>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
          <DocumentsBoard studentId={id} docs={studentDocs} audience="staff" releases={releases} years={years} />
          <div className="flex flex-col gap-4 xl:sticky xl:top-4">
            <DocumentChecklist docs={studentDocs} />
          </div>
        </div>
        <GradesOnRecord grades={grades} years={years} docs={studentDocs} />
      </section>
      <DocumentListCard documents={documents} />
      <EssayReviewPanel studentId={id} />
    </div>
  );
}
