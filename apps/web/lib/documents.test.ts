import { describe, expect, it } from "vitest";
import { checkUpload, checklist, cleanTitle, DOCX, isNew, MAX_BYTES, sniffMime } from "./documents";

const bytes = (...xs: number[]) => new Uint8Array([...xs, ...new Array(32).fill(0)]);
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const DOCX_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...ascii("....[Content_Types].xml....word/document.xml....")]);
const XLSX_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...ascii("....[Content_Types].xml....xl/workbook.xml....")]);
const EXE = bytes(0x4d, 0x5a, 0x90, 0x00);

describe("sniffMime: the real type from the first bytes", () => {
  it("recognises the four allowed types", () => {
    expect(sniffMime(PDF)).toBe("application/pdf");
    expect(sniffMime(PNG)).toBe("image/png");
    expect(sniffMime(JPG)).toBe("image/jpeg");
    expect(sniffMime(DOCX_BYTES)).toBe(DOCX);
  });
  it("rejects anything else, including other Office ZIPs", () => {
    expect(sniffMime(EXE)).toBeNull();
    expect(sniffMime(XLSX_BYTES)).toBeNull();
    expect(sniffMime(new Uint8Array(ascii("%PDX nope")))).toBeNull();
    expect(sniffMime(new Uint8Array())).toBeNull();
  });
});

describe("checkUpload", () => {
  it("accepts a real PDF named .pdf and a JPEG named .jpeg", () => {
    expect(checkUpload("report.pdf", 1000, PDF)).toEqual({ ok: true, mime: "application/pdf", ext: "pdf" });
    expect(checkUpload("scan.JPEG", 1000, JPG)).toMatchObject({ ok: true, mime: "image/jpeg" });
  });
  it("rejects a spoofed extension: a program renamed to .pdf", () => {
    const r = checkUpload("transcript.pdf", 1000, EXE);
    expect(r.ok).toBe(false);
  });
  it("rejects a real file whose name claims another allowed type", () => {
    const r = checkUpload("transcript.pdf", 1000, PNG);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toMatch(/really a PNG/);
  });
  it("rejects oversize files before reading them", () => {
    expect(checkUpload("big.pdf", MAX_BYTES + 1, PDF)).toMatchObject({ ok: false, error: expect.stringMatching(/15 MB/) });
    expect(checkUpload("ok.pdf", MAX_BYTES, PDF).ok).toBe(true);
  });
  it("rejects empty files and unsupported types", () => {
    expect(checkUpload("e.pdf", 0, PDF).ok).toBe(false);
    expect(checkUpload("book.xlsx", 1000, XLSX_BYTES).ok).toBe(false);
  });
});

describe("New badge and checklist", () => {
  it("is New until the newest version is seen", () => {
    expect(isNew({ current_version: 1 }, undefined)).toBe(true);
    expect(isNew({ current_version: 2 }, 1)).toBe(true);
    expect(isNew({ current_version: 2 }, 2)).toBe(false);
    expect(isNew({ current_version: 0 }, undefined)).toBe(false);
  });
  it("lists every expected category and marks the empty ones missing", () => {
    const c = checklist([{ category: "transcripts", current_version: 2 }, { category: "other", current_version: 1 }]);
    expect(c.map((x) => x.category)).toEqual(["transcripts", "test_scores", "certificates", "recommendations", "id_documents"]);
    expect(c.find((x) => x.category === "transcripts")).toMatchObject({ count: 1, missing: false });
    expect(c.filter((x) => x.missing)).toHaveLength(4);
  });
  it("titles fall back to the file name", () => {
    expect(cleanTitle("  ", "grade_10-report.pdf")).toBe("grade 10 report");
    expect(cleanTitle("IGCSE  certificate", "x.pdf")).toBe("IGCSE certificate");
  });
});
