// Demo Day Pitch Video: voiceover timings. SHARED (Phase 1); scene agents read, never edit.
// Source: film-out/demo-day/vo-timings.json, written by scripts/film/dd-timings.mjs (placeholder now,
// real takes later). Every dd-* scene takes its DURATION and sync points from here, so re-timing is
// "re-run dd-timings.mjs --real, re-render": no scene code changes.
import timings from "../../../../../film-out/demo-day/vo-timings.json";

export type Word = { w: string; start: number; end: number };
type SceneT = { n: string; start: number; duration: number; vo: null | { in: number; text: string; words: Word[] } };
const ALL = (timings as unknown as { status: string; scenes: Record<string, SceneT> });
export const VO_STATUS = ALL.status as "placeholder" | "real";
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

/** Timings for one scene: `const V = vo("dd-06-split"); V.duration; V.word("grades"); V.word("your", 2)`. */
export function vo(id: string) {
  const s = ALL.scenes[id];
  if (!s) throw new Error(`No timings for ${id} in vo-timings.json`);
  const words = s.vo?.words ?? [];
  /** Start (ms, scene time) of the nth occurrence (1-based) of a word or a phrase ("family context"). */
  const at = (phrase: string, nth = 1, key: "start" | "end" = "start") => {
    const want = phrase.split(/\s+/).map(norm);
    let seen = 0;
    for (let i = 0; i + want.length <= words.length; i++) {
      if (want.every((w, j) => norm(words[i + j]!.w) === w) && ++seen === nth) return key === "start" ? words[i]!.start : words[i + want.length - 1]!.end;
    }
    throw new Error(`"${phrase}" (#${nth}) is not in the ${id} VO line`);
  };
  return {
    id, duration: s.duration, words,
    voIn: s.vo?.in ?? 0,
    voEnd: words.length ? words[words.length - 1]!.end : 0,
    word: (p: string, nth = 1) => at(p, nth, "start"),
    wordEnd: (p: string, nth = 1) => at(p, nth, "end"),
  };
}
