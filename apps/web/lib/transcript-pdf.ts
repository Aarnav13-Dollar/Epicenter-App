import { getDocumentProxy } from "unpdf";

// Text lines of a PDF, rebuilt from pdf.js text items by their vertical
// position, so a table row ("Physics   HL   7") becomes one line. A scan has
// no text layer and returns no lines; the caller then falls back.

type Item = { str: string; transform: number[] };

export async function pdfLines(bytes: Uint8Array, maxPages = 6): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const lines: string[] = [];
  for (let p = 1; p <= Math.min(pdf.numPages, maxPages); p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items = (content.items as Item[]).filter((i) => typeof i.str === "string" && i.str.trim());
    const rows: { y: number; parts: { x: number; s: string }[] }[] = [];
    for (const it of items) {
      const x = it.transform[4] ?? 0;
      const y = it.transform[5] ?? 0;
      const row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
      if (row) row.parts.push({ x, s: it.str });
      else rows.push({ y, parts: [{ x, s: it.str }] });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) lines.push(r.parts.sort((a, b) => a.x - b.x).map((q) => q.s.trim()).join(" "));
  }
  await pdf.destroy();
  return lines;
}
