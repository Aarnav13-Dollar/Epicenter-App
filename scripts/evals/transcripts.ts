// Eval adapter: transcript reading (../os/evals/transcripts).
// parseTranscriptLines(await pdfLines(bytes)) on each synthetic report card.
// Output: { id: { rows: [{ subject, level, grade, term }], scan: <no text lines> } }
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pdfLines } from "../../apps/web/lib/transcript-pdf";
import { parseTranscriptLines } from "../../apps/web/lib/transcript-parse";
import { env, readCases, run, writeOut } from "./_shared";

type Case = { id: string; file: string };

/** case.file is relative to EVAL_ROOT; fixtures written as "evals/<name>/…" are relative to the OS root. */
function fixture(file: string): string {
  const root = env("EVAL_ROOT");
  for (const p of [join(root, file), join(root, "..", "..", file)]) if (existsSync(p)) return p;
  throw new Error(`fixture not found: ${file} (EVAL_ROOT=${root})`);
}

run(async () => {
  const out: Record<string, unknown> = {};
  for (const c of readCases<Case>()) {
    const lines = await pdfLines(new Uint8Array(readFileSync(fixture(c.file))));
    const { rows } = parseTranscriptLines(lines);
    out[c.id] = { rows: rows.map(({ subject, level, grade, term }) => ({ subject, level, grade, term })), scan: lines.length === 0 };
  }
  writeOut(out);
});
