// Agent A helpers (text scenes only).
// - wordStarts: start times for a run of displayed words, matched to the VO by text and occurrence
//   (robust to re-timed takes), falling back to the word's index in the line.
// - SYNC / land: every line or word lands on the word that says it, at word start + 2 frames (67 ms),
//   never ahead of the voice: the entrance BEGINS at word + SYNC and is short, so it reads as landing.
// - yellowIn: the soft yellow arrival of the act turns (03, 08, 17): 9 frames (300 ms) of EASE.inOut
//   from paper to yellow, complete at `at` (the beat), so it's on the word without a hard flash.
import type { vo } from "@/components/film/dd/vo";
import { EASE, prog, rise } from "@/components/film/motion";
import { PAPER, YELLOW } from "@/components/film/dd/shared";
import { mixHex } from "./mix";

type V = ReturnType<typeof vo>;
export function wordStarts(v: V, display: string[], offset = 0) {
  const seen = new Map<string, number>();
  return display.map((d, i) => {
    const key = d.toLowerCase().replace(/[^a-z0-9']/g, "");
    const n = (seen.get(key) ?? 0) + 1; seen.set(key, n);
    try { return v.word(key, n); } catch { return v.words[offset + i]?.start ?? v.voEnd; }
  });
}

export const SYNC = 67; // 2 frames at 30 fps
export function land(t: number, word: number, opts: { dur?: number; y?: number; blur?: number; scale?: number } = {}) {
  return rise(t, word + SYNC, { dur: 380, y: 30, blur: 6, ...opts });
}
export const YELLOW_IN = 300; // 9 frames
export function yellowIn(t: number, at: number) {
  return mixHex(PAPER, YELLOW, prog(t, at - YELLOW_IN, YELLOW_IN, EASE.inOut));
}
