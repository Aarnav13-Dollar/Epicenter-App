// Stage 16 item 2: the student's Documents. Pure helpers only (no server
// imports), shared by the server actions, the pages and the unit tests.

export const DOCUMENT_CATEGORIES = {
  transcripts: "Transcripts & report cards",
  certificates: "Certificates & awards",
  test_scores: "Test scores",
  recommendations: "Recommendation letters",
  id_documents: "Passport & ID",
  other: "Other",
} as const;
export type DocumentCategory = keyof typeof DOCUMENT_CATEGORIES;
export const CATEGORY_KEYS = Object.keys(DOCUMENT_CATEGORIES) as DocumentCategory[];
export const isCategory = (v: string): v is DocumentCategory => v in DOCUMENT_CATEGORIES;
/** Letters are never released to the family (database CHECK on the release table). */
export const RELEASABLE: DocumentCategory[] = ["transcripts", "certificates", "test_scores", "id_documents", "other"];
/** What the counsellor's checklist expects to see on file. "Other" is never "missing". */
export const EXPECTED: DocumentCategory[] = ["transcripts", "test_scores", "certificates", "recommendations", "id_documents"];

export const MAX_BYTES = 15 * 1024 * 1024;
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export type DocumentMime = "application/pdf" | "image/jpeg" | "image/png" | typeof DOCX;
export const MIME_EXT: Record<DocumentMime, string[]> = {
  "application/pdf": ["pdf"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  [DOCX]: ["docx"],
};
export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.docx";

const startsWith = (b: Uint8Array, sig: number[], at = 0) => b.length >= at + sig.length && sig.every((x, i) => b[at + i] === x);
const contains = (b: Uint8Array, text: string) => {
  const needle = Array.from(text, (c) => c.charCodeAt(0));
  outer: for (let i = 0; i <= b.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (b[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
};

/**
 * The file's real type, read from its first bytes (and, for DOCX, the ZIP's
 * entry names), never from its name or the browser's MIME claim.
 */
export function sniffMime(bytes: Uint8Array): DocumentMime | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  // DOCX is a ZIP holding [Content_Types].xml and a word/ part. A bare ZIP, XLSX or PPTX is not.
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) && contains(bytes, "[Content_Types].xml") && contains(bytes, "word/")) return DOCX;
  return null;
}

export const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

export type UploadCheck = { ok: true; mime: DocumentMime; ext: string } | { ok: false; error: string };

/** Size first (cheap), then the real type, then that the name agrees with it. */
export function checkUpload(name: string, size: number, bytes: Uint8Array): UploadCheck {
  if (size <= 0) return { ok: false, error: "That file is empty." };
  if (size > MAX_BYTES) return { ok: false, error: "Keep each file under 15 MB." };
  const mime = sniffMime(bytes);
  if (!mime) return { ok: false, error: "Upload a PDF, JPG, PNG or Word (.docx) file." };
  const ext = extOf(name);
  if (!MIME_EXT[mime].includes(ext)) return { ok: false, error: `This file's name says .${ext || "nothing"}, but it is really a ${label(mime)}. Rename it and try again.` };
  return { ok: true, mime, ext: MIME_EXT[mime][0]! };
}
const label = (m: DocumentMime) => (m === "application/pdf" ? "PDF" : m === "image/png" ? "PNG image" : m === "image/jpeg" ? "JPG image" : "Word document");

export const cleanTitle = (title: string, fallbackName: string) => {
  const t = title.replace(/\s+/g, " ").trim() || fallbackName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return t.slice(0, 120) || "Untitled";
};

export const formatSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export interface DocVersion { id: string; version: number; storage_path: string; mime_type: DocumentMime; size_bytes: number; original_name: string | null; uploaded_at: string; uploader: string | null }
export interface StudentDocument {
  id: string; student_id: string; category: DocumentCategory; title: string; current_version: number;
  confidential: boolean; created_at: string; updated_at: string; versions: DocVersion[];
}

/** A document is "New" to a staff member until they open its newest version. */
export const isNew = (doc: Pick<StudentDocument, "current_version">, seenVersion: number | undefined) => doc.current_version > 0 && (seenVersion ?? 0) < doc.current_version;

export interface ChecklistItem { category: DocumentCategory; label: string; count: number; missing: boolean }
export function checklist(docs: Pick<StudentDocument, "category" | "current_version">[]): ChecklistItem[] {
  return EXPECTED.map((category) => {
    const count = docs.filter((d) => d.category === category && d.current_version > 0).length;
    return { category, label: DOCUMENT_CATEGORIES[category], count, missing: count === 0 };
  });
}

export function groupByCategory<T extends { category: DocumentCategory }>(docs: T[]): { category: DocumentCategory; label: string; docs: T[] }[] {
  return CATEGORY_KEYS.map((category) => ({ category, label: DOCUMENT_CATEGORIES[category], docs: docs.filter((d) => d.category === category) }));
}
