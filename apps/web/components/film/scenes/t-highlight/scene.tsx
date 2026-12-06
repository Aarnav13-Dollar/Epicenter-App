"use client";
// t-highlight: the highlighter sweep as a full-frame transition, for text reveals in the edit.
// The same gesture as fx.tsx Highlight (a yellow bar wiping left→right, EASE.inOut, the app's
// yellow-box headings), scaled to the frame: it covers, holds full coverage (the editor cuts on
// T.covered…T.clear), then clears off to the right, faster than it came in (exits use EASE.in).
// No logo, no text: a plain bar. In ?alpha=1 only the bar is opaque.
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog } from "@/components/film/motion";

export const DURATION = 800;
const T = { sweep: 0, covered: 440, clear: 560 } as const; // full coverage 440–560ms (hero 500)
const W = 1080, H = 1920;
const LEAD = 40; // rounded leading edge radius: the marker's tip; pushed off-frame at full coverage

export function HighlightScene() {
  return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>;
}

function Frame({ t }: { t: number }) {
  // Leading (right) edge sweeps in; trailing (left) edge follows it out.
  const right = lerp(0, W + LEAD, prog(t, T.sweep, T.covered - T.sweep, EASE.inOut));
  const left = lerp(-LEAD, W, prog(t, T.clear, DURATION - T.clear - 40, EASE.in));
  if (right - left <= 0.5 || left >= W) return null;
  return (
    <div aria-hidden className="absolute top-0" style={{ left, width: right - left, height: H, background: "#EDC001", borderRadius: LEAD }} />
  );
}
