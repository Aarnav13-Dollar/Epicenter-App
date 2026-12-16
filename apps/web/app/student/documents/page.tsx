import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadGrades, loadReleases, loadStudentDocuments, loadYears } from "@/lib/documents-load";
import { DocumentsBoard } from "@/components/documents/documents-board";
import { GradesOnRecord } from "@/components/documents/grades-on-record";
import { UploadDocument } from "@/components/documents/upload-document";

// Stage 16 item 2: the student's own documents. RLS returns only this
// student's files, and never a letter their counsellor uploaded.
export default async function StudentDocumentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const [docs, releases, years, grades] = await Promise.all([loadStudentDocuments(db, user.id), loadReleases(db, user.id), loadYears(db), loadGrades(db, user.id)]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Documents</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Documents</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-secondary">Keep your transcripts, certificates, test scores and ID here. Your counsellor sees them as soon as you upload.</p>
        </div>
        <UploadDocument studentId={user.id} mode={{ kind: "new" }} />
      </div>
      <DocumentsBoard studentId={user.id} docs={docs} audience="student" releases={releases} years={years} />
      <GradesOnRecord grades={grades} years={years} docs={docs} />
    </div>
  );
}
