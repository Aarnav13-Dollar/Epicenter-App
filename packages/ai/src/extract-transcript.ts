// Stage 16 item 3: Gemini fallback for reading grades from a scanned transcript
// (no PDF text layer, or a JPG/PNG photo). Only called when
// aiEnabled("transcript_extraction") is true and the deterministic text parse
// found nothing. Its output is raw rows; the app validates them and shows them
// as an editable draft that a person confirms. Nothing is saved from here.

import { generate } from "./client";

export interface ExtractedTranscript { rows: unknown[]; year: string | null }

const SYSTEM = [
  "You read school transcripts and report cards.",
  "Copy only what is printed: subject, level (HL, SL, Core, or null), grade exactly as printed, and term (e.g. Term 1, Semester 2, Final).",
  "Never guess, infer or fill in a grade that is not printed. If nothing is legible, return no rows.",
  "Return JSON only: {\"year\": \"YYYY-YY\" or null, \"rows\": [{\"subject\": string, \"level\": string|null, \"grade\": string, \"term\": string}]}.",
].join(" ");

export async function extractTranscript(file: { base64: string; mimeType: string }): Promise<ExtractedTranscript> {
  const text = await generate({ system: SYSTEM, prompt: "Read the grades from this document.", file, json: true, temperature: 0 });
  try {
    const parsed = JSON.parse(text) as { rows?: unknown; year?: unknown };
    return {
      rows: Array.isArray(parsed.rows) ? parsed.rows.slice(0, 80) : [],
      year: typeof parsed.year === "string" && /^20\d\d-\d\d$/.test(parsed.year) ? parsed.year : null,
    };
  } catch {
    return { rows: [], year: null };
  }
}
