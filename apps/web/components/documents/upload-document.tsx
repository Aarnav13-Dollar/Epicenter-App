"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Upload } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/client";
import { registerUpload } from "@/lib/actions/documents";
import { ACCEPT, CATEGORY_KEYS, DOCUMENT_CATEGORIES, extOf, MAX_BYTES, type DocumentCategory } from "@/lib/documents";
import { useToast } from "@/components/shared/toast";

export const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const CONTENT_TYPE: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };

type Mode = { kind: "new"; category?: DocumentCategory } | { kind: "replace"; documentId: string; title: string; category: DocumentCategory };

/**
 * Upload a new document, or a new version of one. The file goes straight to
 * the private bucket as the signed-in user (storage RLS checks the student
 * folder); the server then reads it back and checks its real type before
 * recording it. The checks here are only to answer quickly.
 */
export function UploadDocument({ studentId, mode, staff = false, trigger }: { studentId: string; mode: Mode; staff?: boolean; trigger?: "button" | "small" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<DocumentCategory>(mode.kind === "new" ? mode.category ?? "transcripts" : mode.category);
  const running = useRef(false);
  const router = useRouter();
  const [, start] = useTransition();
  const toast = useToast();
  const isNew = mode.kind === "new";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (running.current) return;
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return setError("Choose a file.");
    if (file.size > MAX_BYTES) return setError("Keep each file under 15 MB.");
    const ext = extOf(file.name);
    const type = CONTENT_TYPE[ext];
    if (!type) return setError("Upload a PDF, JPG, PNG or Word (.docx) file.");
    running.current = true; setBusy(true); setError(null);
    try {
      const documentId = isNew ? crypto.randomUUID() : mode.documentId;
      const path = `${studentId}/${documentId}/${crypto.randomUUID()}.${ext === "jpeg" ? "jpg" : ext}`;
      const { error: up } = await createClient().storage.from("student-documents").upload(path, file, { contentType: type, upsert: false });
      if (up) { setError(/size|large/i.test(up.message) ? "Keep each file under 15 MB." : /mime|type/i.test(up.message) ? "Upload a PDF, JPG, PNG or Word (.docx) file." : "We couldn't upload that file. Please try again."); return; }
      const r = await registerUpload({ studentId, documentId, isNew, category, title: String(fd.get("title") ?? ""), path, name: file.name });
      if (r.error) { setError(r.error); return; }
      setOpen(false);
      toast({ text: isNew ? "Document uploaded" : `Version ${r.version} uploaded` });
      start(() => router.refresh());
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      running.current = false; setBusy(false);
    }
  }

  const label = isNew ? "Upload a document" : "Replace";
  return (
    <>
      {!isNew
        ? <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><RefreshCw aria-hidden />Replace<span className="sr-only">: {mode.title}</span></Button>
        : trigger === "small"
          ? <Button size="sm" variant="tertiary" onClick={() => setOpen(true)}><Upload aria-hidden />Add a file<span className="sr-only"> to {DOCUMENT_CATEGORIES[category]}</span></Button>
          : <Button onClick={() => setOpen(true)}><Upload aria-hidden />{label}</Button>}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null); }}>
        <DialogContent className="bg-glass-heavy">
          <DialogHeader>
            <DialogTitle>{isNew ? "Upload a document" : `Replace “${mode.title}”`}</DialogTitle>
            <DialogDescription>
              {isNew
                ? staff ? "The student and the counselling team see it. A recommendation letter you upload stays confidential to the team." : "You, your counsellor and the Head of Counselling can see it. Your family sees it only if your counsellor shares that kind of document with them."
                : "The new file becomes the current version. Earlier versions stay in the history."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            {isNew ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm font-medium text-ink">Category
                  <select name="category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className={field}>
                    {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{DOCUMENT_CATEGORIES[k]}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium text-ink">Title <span className="sr-only">(optional)</span>
                  <input name="title" maxLength={120} placeholder="e.g. Grade 10 final report" className={field} />
                </label>
              </div>
            ) : null}
            <label className="flex flex-col gap-1 text-sm font-medium text-ink">File
              <input name="file" type="file" required accept={ACCEPT} className="text-sm file:mr-3 file:rounded-md file:border file:border-border-soft file:bg-surface-raised file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-ink" />
              <span className="text-xs font-normal text-ink-secondary">PDF, JPG, PNG or Word (.docx), up to 15 MB.</span>
            </label>
            {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
