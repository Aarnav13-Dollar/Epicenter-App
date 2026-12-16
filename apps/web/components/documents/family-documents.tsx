import { Card, CardDescription, CardHeader, CardTitle } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadStudentDocuments } from "@/lib/documents-load";
import type { Child } from "@/lib/family";
import { DocumentsBoard } from "./documents-board";

/**
 * The parent's view of their child's Documents: only the categories the
 * counsellor has released, and never a recommendation letter. RLS enforces
 * both; this component simply shows what arrives. The child is resolved the
 * same way ParentGate does, so it can't differ from the rest of the page.
 */
export async function FamilyDocuments({ wanted }: { wanted?: string }) {
  const db = await createClient();
  const { data } = await db.rpc("my_children");
  const kids = (data ?? []) as Child[];
  const child = kids.find((c) => c.student_id === wanted) ?? kids[0];
  if (!child?.consented) return null;
  const docs = await loadStudentDocuments(db, child.student_id);
  return (
    <section aria-label="Documents" className="mt-6 flex flex-col gap-3" data-testid="family-documents">
      {docs.length ? (
        <>
          <div><h2 className="text-lg font-bold text-ink">Documents</h2><p className="text-sm text-ink-secondary">Shared with you by {child.first_name}&rsquo;s counsellor.</p></div>
          <DocumentsBoard studentId={child.student_id} docs={docs} audience="parent" />
        </>
      ) : (
        <Card><CardHeader><CardTitle>Documents</CardTitle><CardDescription>{child.first_name}&rsquo;s counsellor hasn&rsquo;t shared any documents with you yet.</CardDescription></CardHeader></Card>
      )}
    </section>
  );
}
