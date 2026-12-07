// Agent A helper (text scenes only): start times for a run of displayed words, matched to the VO by
// text and occurrence (robust to re-timed takes), falling back to the word's index in the line.
import type { vo } from "@/components/film/dd/vo";

type V = ReturnType<typeof vo>;
export function wordStarts(v: V, display: string[], offset = 0) {
  const seen = new Map<string, number>();
  return display.map((d, i) => {
    const key = d.toLowerCase().replace(/[^a-z0-9']/g, "");
    const n = (seen.get(key) ?? 0) + 1; seen.set(key, n);
    try { return v.word(key, n); } catch { return v.words[offset + i]?.start ?? v.voEnd; }
  });
}
